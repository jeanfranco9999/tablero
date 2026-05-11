import { useState, useCallback } from 'react';
import {
  createApiClient,
  getIterations,
  getTestCasesByIteration,
  groupTestCasesByProductAndState,
  getBugsByIteration,
  normalizePath,
} from '../services/azureApi';
import { analyzeRecurrence } from '../utils/bugSimilarity';
import { resolutionByDeveloper, resolutionByAreaPath } from '../utils/dateHelpers';

const initialState = {
  loading: false,
  error: null,
  lastUpdated: null,
  iterations: [],
  selectedIterations: [],
  previousWaveLabel: null,
  testResultsByArea: {},
  currentBugs: [],
  previousBugs: [],
  recurrentBugs: [],
  waveTimeline: [],
  resolutionDev: [],
  resolutionArea: [],
};

export function useAzureDevOps() {
  const [state, setState] = useState(initialState);

  const setPartial = useCallback(
    (patch) => setState(prev => ({ ...prev, ...patch })),
    []
  );

  // Carga SOLO las iteraciones (para poblar el selector sin requerir waves seleccionados)
  const fetchIterations = useCallback(async (config) => {
    const { organization, project, pat } = config;
    if (!organization || !project || !pat) return;

    createApiClient(organization, project, pat);
    setPartial({ loading: true, error: null });

    try {
      const allIterations = await getIterations();
      const leafIterations = allIterations.filter(
        i => !allIterations.some(j => j.path.startsWith(i.path + '\\'))
      );
      const iterations = [...leafIterations].sort((a, b) => {
        if (!a.startDate && !b.startDate) return 0;
        if (!a.startDate) return 1;
        if (!b.startDate) return -1;
        return new Date(a.startDate) - new Date(b.startDate);
      });
      setPartial({ iterations, loading: false });
    } catch (err) {
      console.error('[QA] Error cargando iteraciones:', err);
      const status = err?.response?.status;
      const detail = status === 401
        ? 'Token inválido o sin permisos. Verifica tu PAT.'
        : status === 404
          ? 'Organización o proyecto no encontrado.'
          : err?.response?.data?.message || err.message || 'Error al conectar';
      setPartial({ loading: false, error: detail });
    }
  }, [setPartial]);

  const fetchAll = useCallback(async (config) => {
    const { organization, project, pat, selectedWaves = [], dateRange } = config;
    const hasWaves     = selectedWaves.length > 0;
    const hasDateRange = dateRange?.start && dateRange?.end;

    if (!organization || !project || !pat) {
      setPartial({ error: 'Completa todos los campos de configuración.' });
      return;
    }
    if (!hasWaves && !hasDateRange) return; // nada que cargar

    createApiClient(organization, project, pat);
    setPartial({ loading: true, error: null });

    try {
      // 1. Todas las iteraciones del proyecto
      const allIterations = await getIterations();

      // Filtrar solo hojas (sin hijos) y ordenar por fecha
      const leafIterations = allIterations.filter(
        i => !allIterations.some(j => j.path.startsWith(i.path + '\\'))
      );
      const iterations = [...leafIterations].sort((a, b) => {
        if (!a.startDate && !b.startDate) return 0;
        if (!a.startDate) return 1;
        if (!b.startDate) return -1;
        return new Date(a.startDate) - new Date(b.startDate);
      });

      setPartial({ iterations });

      // 2. Resolver las iteraciones seleccionadas
      const selectedIterations = selectedWaves
        .map(waveName => {
          const norm = normalizePath(waveName);
          return iterations.find(i => matchIteration(i, norm)) || null;
        })
        .filter(Boolean);

      // Si solo hay fechas sin iteraciones, usar el proyecto como scope raíz
      const projectRootPath = project; // "Éxodo" → UNDER 'Éxodo' = todo el proyecto
      const queryPaths = selectedIterations.length > 0
        ? selectedIterations.map(i => i.path)
        : [projectRootPath];

      const dr = hasDateRange ? dateRange : null;

      console.log('[QA] Query paths:', queryPaths, '| Date range:', dr);

      // Índice de la iteración más antigua seleccionada (para análisis de recurrencia)
      const earliestIdx = selectedIterations.length > 0
        ? iterations.findIndex(i => i.id === selectedIterations[0].id)
        : -1;

      // 3. Test cases — una sola query IN con todos los paths (igual que Azure DevOps)
      const mergedTestCases = await getTestCasesByIteration(queryPaths, dr);
      const testResultsByArea = groupTestCasesByProductAndState(mergedTestCases);

      console.log('[QA] Test cases total:', mergedTestCases.length);

      // 4. Bugs — una sola query IN con todos los paths, con filtro de fecha opcional
      const bugsRaw = await getBugsByIteration(queryPaths, dr);
const currentBugs = bugsRaw.map(b => {
        // Determinar a qué wave pertenece según su IterationPath
        const bugIter = normalizePath(b.fields['System.IterationPath'] || '');
        const matchedIter = selectedIterations.find(
          i => normalizePath(i.path) === bugIter
        );
        const label = matchedIter?.name || (dr ? `${dr.start} → ${dr.end}` : bugIter);
        return { ...b, _wave: label };
      });

      // 5. Wave Anterior — mismas iteraciones seleccionadas, período anterior al dateRange
      //    Las iteraciones pueden correr en paralelo, así que no se busca "la iteración anterior"
      //    en el listado, sino el mismo scope con el período de fechas previo.
      const fmt = d => new Date(d).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
      let previousDateRange = null;
      let previousWaveLabel = null;

      if (dr) {
        const start = new Date(dr.start + 'T00:00:00');
        const end   = new Date(dr.end   + 'T00:00:00');
        const durationMs = end - start;
        const prevEnd   = new Date(start.getTime() - 86400000);       // día antes del inicio actual
        const prevStart = new Date(prevEnd.getTime() - durationMs);   // misma duración hacia atrás
        previousDateRange = {
          start: prevStart.toISOString().split('T')[0],
          end:   prevEnd.toISOString().split('T')[0],
        };
        const iterLabel = selectedIterations.length > 0
          ? selectedIterations.map(i => i.name).join(', ') + ' · '
          : '';
        previousWaveLabel = `${iterLabel}${fmt(prevStart)} – ${fmt(prevEnd)}`;
      } else {
        // Sin dateRange: usar las fechas reales de las iteraciones seleccionadas
        const withDates = selectedIterations.filter(i => i.startDate && i.finishDate);
        if (withDates.length > 0) {
          const earliest = withDates.reduce((a, b) =>
            new Date(a.startDate) < new Date(b.startDate) ? a : b);
          const latest = withDates.reduce((a, b) =>
            new Date(a.finishDate) > new Date(b.finishDate) ? a : b);
          const start = new Date(earliest.startDate);
          const end   = new Date(latest.finishDate);
          const durationMs = end - start;
          const prevEnd   = new Date(start.getTime() - 86400000);
          const prevStart = new Date(prevEnd.getTime() - durationMs);
          previousDateRange = {
            start: prevStart.toISOString().split('T')[0],
            end:   prevEnd.toISOString().split('T')[0],
          };
          previousWaveLabel = `${selectedIterations.map(i => i.name).join(', ')} · ${fmt(prevStart)} – ${fmt(prevEnd)}`;
        }
      }

      const previousBugs = previousDateRange
        ? (await getBugsByIteration(queryPaths, previousDateRange))
            .map(b => ({ ...b, _wave: previousWaveLabel || 'Wave anterior' }))
        : [];

      console.log('[QA] Current bugs:', currentBugs.length, '| Previous bugs:', previousBugs.length);

      // 6. Timeline de 3 waves: antepasado → pasado → actual
      //    Cada wave = 14 días (2 semanas). Siempre basado en el rango de fechas seleccionado.
      const WAVE_DAYS = 14;
      let recurrentBugs = [];
      let waveTimeline = [];

      if (dr) {
        const actualStart = new Date(dr.start + 'T00:00:00');
        const actualEnd   = new Date(dr.end   + 'T00:00:00');

        const pasadoEnd   = new Date(actualStart.getTime() - 86400000);
        const pasadoStart = new Date(pasadoEnd.getTime() - (WAVE_DAYS - 1) * 86400000);

        const antepasadoEnd   = new Date(pasadoStart.getTime() - 86400000);
        const antepasadoStart = new Date(antepasadoEnd.getTime() - (WAVE_DAYS - 1) * 86400000);

        const toRange = (s, e) => ({
          start: s.toISOString().split('T')[0],
          end:   e.toISOString().split('T')[0],
        });
        const fmtRange = (s, e) => {
          const f = d => d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
          return `${f(s)} – ${f(e)}`;
        };

        const labelActual     = fmtRange(actualStart, actualEnd);
        const labelPasado     = fmtRange(pasadoStart, pasadoEnd);
        const labelAntepasado = fmtRange(antepasadoStart, antepasadoEnd);
        waveTimeline = [labelAntepasado, labelPasado, labelActual];

        const [bugsAntepasado, bugsPasado] = await Promise.all([
          getBugsByIteration(queryPaths, toRange(antepasadoStart, antepasadoEnd)),
          getBugsByIteration(queryPaths, toRange(pasadoStart, pasadoEnd)),
        ]);

        const bugsByWave = {
          [labelAntepasado]: bugsAntepasado.map(b => ({ ...b, _wave: labelAntepasado })),
          [labelPasado]:     bugsPasado.map(b => ({ ...b, _wave: labelPasado })),
          [labelActual]:     currentBugs.map(b => ({ ...b, _wave: labelActual })),
        };

        recurrentBugs = analyzeRecurrence(bugsByWave);
      }

      // 7. Tiempo de resolución — usa ResolvedDate (dev terminó) o ClosedDate como fallback
      const closedBugs = currentBugs.filter(
        b => b.fields['Microsoft.VSTS.Common.ResolvedDate']
          || b.fields['Microsoft.VSTS.Common.ClosedDate']
      );

      setState({
        loading: false,
        error: null,
        lastUpdated: new Date().toISOString(),
        iterations,
        selectedIterations,
        previousWaveLabel,
        testResultsByArea,
        currentBugs,
        previousBugs,
        recurrentBugs,
        waveTimeline,
        resolutionDev: resolutionByDeveloper(closedBugs),
        resolutionArea: resolutionByAreaPath(closedBugs),
      });

    } catch (err) {
      console.error('[QA] Error:', err);
      const status = err?.response?.status;
      const apiMsg = err?.response?.data?.message || err?.response?.data?.value;
      const detail = status === 401
        ? 'Token inválido o sin permisos. Verifica tu PAT en la configuración.'
        : status === 404
          ? 'Organización o proyecto no encontrado. Verifica los datos de configuración.'
          : apiMsg || err.message || 'Error al conectar con Azure DevOps';
      setPartial({ loading: false, error: detail });
    }
  }, [setPartial]);

  return { state, fetchAll, fetchIterations };
}

function matchIteration(iter, waveNorm) {
  const iterPath = normalizePath(iter.path);
  const iterName = iter.name;
  return (
    iterPath === waveNorm ||
    iterName === waveNorm ||
    iterPath.endsWith('\\' + waveNorm) ||
    waveNorm.endsWith('\\' + iterName) ||
    iterName.toLowerCase() === waveNorm.toLowerCase()
  );
}
