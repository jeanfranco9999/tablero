import { useState, useEffect, useCallback, useMemo } from 'react';
import { STORAGE_KEY, DEFAULT_CONFIG } from './config';
import { useAzureDevOps } from './hooks/useAzureDevOps';
import { extractProduct } from './services/azureApi';

import ConfigPanel from './components/ui/ConfigPanel';
import ErrorMessage from './components/ui/ErrorMessage';
import Card from './components/ui/Card';
import Loader from './components/ui/Loader';
import WaveSelector from './components/ui/WaveSelector';
import DateRangePicker from './components/ui/DateRangePicker';
import ProductFilter from './components/ui/ProductFilter';

import TestSummaryChart from './components/charts/TestSummaryChart';
import TestByProductChart from './components/charts/TestByProductChart';
import BugsComparisonSection from './components/charts/BugsComparisonSection';
import BugClassificationChart from './components/charts/BugClassificationChart';
import RecurringBugsChart from './components/charts/RecurringBugsChart';
import ResolutionTimeChart from './components/charts/ResolutionTimeChart';
import DetectionRateChart from './components/charts/DetectionRateChart';

export default function App() {
  const [dark, setDark] = useState(true);
  const [showConfig, setShowConfig] = useState(false);
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [selectedProducts, setSelectedProducts] = useState([]); // [] = todos
  const { state, fetchAll, fetchIterations } = useAzureDevOps();

  // Cargar config guardada al iniciar
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      if (saved.organization) {
        // Migración: si venía de currentWave (string) → selectedWaves (array)
        if (saved.currentWave && !saved.selectedWaves) {
          saved.selectedWaves = saved.currentWave ? [saved.currentWave] : [];
          delete saved.currentWave;
        }
        setConfig({ ...DEFAULT_CONFIG, ...saved });
      } else {
        setShowConfig(true);
      }
    } catch {
      setShowConfig(true);
    }
  }, []);

  const saveConfig = useCallback((newConfig) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newConfig));
    setConfig(newConfig);
  }, []);

  const handleSave = useCallback((newConfig) => {
    saveConfig(newConfig);
    // Al guardar config nueva, cargar iteraciones primero
    fetchIterations(newConfig);
  }, [saveConfig, fetchIterations]);

  const handleRefresh = useCallback(() => {
    if (config.organization) fetchAll(config);
  }, [config, fetchAll]);

  // Cuando cambia la selección de waves, recargar datos
  const handleWaveChange = useCallback((selectedWaves) => {
    const newConfig = { ...config, selectedWaves, dateRange };
    saveConfig(newConfig);
    if (selectedWaves.length > 0 || (dateRange?.start && dateRange?.end)) fetchAll(newConfig);
  }, [config, dateRange, saveConfig, fetchAll]);

  // Cuando cambia el rango de fechas
  const handleDateChange = useCallback((range) => {
    setDateRange(range);
    const newConfig = { ...config, dateRange: range };
    saveConfig(newConfig);
    const hasWaves = config.selectedWaves?.length > 0;
    const hasRange = range?.start && range?.end;
    if (hasWaves || hasRange) fetchAll(newConfig);
  }, [config, saveConfig, fetchAll]);

  // Al iniciar: cargar iteraciones si hay credenciales, luego datos si hay waves
  useEffect(() => {
    if (config.organization && config.project && config.pat) {
      fetchIterations(config).then(() => {
        if (config.selectedWaves?.length > 0) fetchAll(config);
      });
    }
  }, []); // solo al montar

  const {
    loading, error, lastUpdated,
    iterations, selectedIterations, previousWaveLabel,
    testResultsByArea, testCases, currentBugs, previousBugs,
    recurrentBugs, waveTimeline, resolutionDev, resolutionArea,
  } = state;

  const selectedWaves = config.selectedWaves || [];
  const previousWave  = previousWaveLabel || null;

  // Lista de productos disponibles (unión de test cases + bugs)
  const allProducts = useMemo(() => {
    const fromTests = Object.keys(testResultsByArea);
    const fromBugs  = currentBugs.map(b => extractProduct(b.fields['System.AreaPath']));
    return [...new Set([...fromTests, ...fromBugs])].sort();
  }, [testResultsByArea, currentBugs]);

  // Limpiar selección si ya no existen esos productos en los nuevos datos
  useEffect(() => {
    if (allProducts.length === 0) return;
    setSelectedProducts(prev => prev.filter(p => allProducts.includes(p)));
  }, [allProducts]);

  // Datos filtrados por producto ([] = sin filtro = todos)
  const filteredTestResultsByArea = useMemo(() => {
    if (selectedProducts.length === 0) return testResultsByArea;
    return Object.fromEntries(
      Object.entries(testResultsByArea).filter(([p]) => selectedProducts.includes(p))
    );
  }, [testResultsByArea, selectedProducts]);

  const filteredTestCases = useMemo(() => {
    if (selectedProducts.length === 0) return testCases;
    return testCases.filter(
      tc => selectedProducts.includes(extractProduct(tc.fields['System.AreaPath']))
    );
  }, [testCases, selectedProducts]);

  const filteredCurrentBugs = useMemo(() => {
    if (selectedProducts.length === 0) return currentBugs;
    return currentBugs.filter(
      b => selectedProducts.includes(extractProduct(b.fields['System.AreaPath']))
    );
  }, [currentBugs, selectedProducts]);

  const filteredPreviousBugs = useMemo(() => {
    if (selectedProducts.length === 0) return previousBugs;
    return previousBugs.filter(
      b => selectedProducts.includes(extractProduct(b.fields['System.AreaPath']))
    );
  }, [previousBugs, selectedProducts]);

  // Etiqueta del periodo activo para subtítulos de gráficos
  const hasDateRange = dateRange?.start && dateRange?.end;
  const fmt = iso => new Date(iso + 'T00:00:00').toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
  const dateLabel = hasDateRange ? `${fmt(dateRange.start)} – ${fmt(dateRange.end)}` : '';

  const waveLabel = hasDateRange && selectedWaves.length === 0
    ? dateLabel
    : selectedWaves.length === 0
      ? '—'
      : hasDateRange
        ? `${selectedWaves.join(', ')} · ${dateLabel}`
        : selectedWaves.length === 1
          ? selectedWaves[0]
          : selectedWaves.join(', ');

  const bgClass     = dark ? 'bg-gray-900 text-white' : 'bg-gray-50 text-gray-900';
  const headerClass = dark ? 'bg-gray-800/80 border-gray-700' : 'bg-white/80 border-gray-200';

  return (
    <div className={`min-h-screen ${bgClass} transition-colors duration-300`}>

      {/* ── Header ──────────────────────────────────────────────────── */}
      <header className={`sticky top-0 z-40 backdrop-blur-md border-b ${headerClass} px-6 py-3`}>
        <div className="max-w-screen-2xl mx-auto flex items-center justify-between gap-4">

          {/* Logo + título */}
          <div className="flex items-center gap-3 flex-shrink-0">
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-bold leading-none">QA Dashboard</h1>
              <p className={`text-xs mt-0.5 ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
                {config.project || 'Sin proyecto'} · {waveLabel}
              </p>
            </div>
          </div>

          {/* Controles */}
          <div className="flex items-center gap-2 flex-wrap justify-end">

            {/* Filtro por fechas */}
            <DateRangePicker
              value={dateRange}
              onChange={handleDateChange}
              dark={dark}
              disabled={!config.organization || !config.pat}
            />

            {/* Filtro por producto */}
            <ProductFilter
              products={allProducts}
              selected={selectedProducts}
              onChange={setSelectedProducts}
              dark={dark}
              disabled={!lastUpdated}
            />

            {/* Multi-selector de iteraciones */}
            <WaveSelector
              iterations={iterations}
              selected={selectedWaves}
              onChange={handleWaveChange}
              dark={dark}
              loading={loading && iterations.length === 0}
              onRetry={() => fetchIterations(config)}
              disabled={!config.organization || !config.project || !config.pat}
            />

            {/* Refresh */}
            <button
              onClick={handleRefresh}
              disabled={loading || selectedWaves.length === 0}
              title="Recargar datos"
              className={`p-2 rounded-lg transition-colors disabled:opacity-50
                ${dark ? 'bg-gray-700 hover:bg-gray-600 text-gray-300'
                       : 'bg-gray-100 hover:bg-gray-200 text-gray-700'}`}
            >
              <svg className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`}
                fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>

            {/* Dark mode */}
            <button
              onClick={() => setDark(d => !d)}
              title={dark ? 'Modo claro' : 'Modo oscuro'}
              className={`p-2 rounded-lg transition-colors
                ${dark ? 'bg-gray-700 hover:bg-gray-600 text-yellow-400'
                       : 'bg-gray-100 hover:bg-gray-200 text-gray-700'}`}
            >
              {dark
                ? <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                : <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                  </svg>
              }
            </button>

            {/* Config */}
            <button
              onClick={() => setShowConfig(true)}
              title="Configuración"
              className="p-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* ── Main ────────────────────────────────────────────────────── */}
      <main className="max-w-screen-2xl mx-auto px-6 py-6">

        {/* Sin configuración */}
        {!config.organization && !loading && (
          <div className="flex flex-col items-center justify-center min-h-[60vh] gap-6 text-center">
            <div className="w-16 h-16 rounded-2xl bg-blue-600/20 flex items-center justify-center">
              <svg className="w-8 h-8 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                  d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <div>
              <h2 className={`text-2xl font-bold mb-2 ${dark ? 'text-white' : 'text-gray-900'}`}>
                Bienvenido al QA Dashboard
              </h2>
              <p className={`text-base ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
                Configura tu conexión con Azure DevOps para comenzar
              </p>
            </div>
            <button
              onClick={() => setShowConfig(true)}
              className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-lg transition-colors"
            >
              Configurar conexión
            </button>
          </div>
        )}

        {/* Sin iteraciones seleccionadas (pero conectado) */}
        {config.organization && iterations.length > 0 && selectedWaves.length === 0 && !loading && (
          <div className={`flex flex-col items-center justify-center min-h-[40vh] gap-3 text-center`}>
            <svg className={`w-12 h-12 ${dark ? 'text-gray-600' : 'text-gray-300'}`}
              fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <p className={`text-lg font-medium ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
              Selecciona una o más iteraciones para ver los datos
            </p>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="mb-6">
            <ErrorMessage message={error} onRetry={handleRefresh} dark={dark} />
          </div>
        )}

        {/* Loading inicial */}
        {loading && !lastUpdated && !error && (
          <Loader dark={dark} count={4} />
        )}

        {/* Gráficos */}
        {(lastUpdated || (loading && lastUpdated)) && (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

            {/* 1. Resumen general */}
            <Card dark={dark} lastUpdated={lastUpdated}
              title="Resumen General"
              subtitle={`Test cases por estado — ${waveLabel}`}>
              <TestSummaryChart
                testResultsByArea={filteredTestResultsByArea}
                testCases={filteredTestCases}
                loading={loading}
                dark={dark}
                organization={config.organization}
                project={config.project}
              />
            </Card>

            {/* 2. Test cases por producto */}
            <Card dark={dark} lastUpdated={lastUpdated}
              title="Test Cases por Producto"
              subtitle={`Desglose por área — ${waveLabel}`}>
              <TestByProductChart
                testResultsByArea={filteredTestResultsByArea}
                testCases={filteredTestCases}
                loading={loading}
                dark={dark}
                organization={config.organization}
                project={config.project}
              />
            </Card>

            {/* 3. Tasa de detección por producto */}
            <Card dark={dark} lastUpdated={lastUpdated}
              title="Tasa de Detección de Bugs por Producto"
              subtitle={`Bugs encontrados / TC ejecutados — ${waveLabel}`}>
              <DetectionRateChart
                testResultsByArea={filteredTestResultsByArea}
                bugs={filteredCurrentBugs}
                loading={loading}
                dark={dark}
              />
            </Card>

            {/* 4. Clasificación de bugs actuales */}
            <Card dark={dark} lastUpdated={lastUpdated}
              title="Estado de Bugs por Producto"
              subtitle={`New · Active · Resolved · Closed — ${waveLabel}`}>
              <BugClassificationChart
                bugs={filteredCurrentBugs}
                loading={loading}
                dark={dark}
                organization={config.organization}
                project={config.project}
              />
            </Card>

            {/* 5 & 6. Bugs: wave anterior vs actual */}
            <BugsComparisonSection
              currentBugs={filteredCurrentBugs}
              previousBugs={filteredPreviousBugs}
              currentWave={waveLabel}
              previousWave={previousWave}
              loading={loading}
              dark={dark}
              lastUpdated={lastUpdated}
              organization={config.organization}
              project={config.project}
            />

            {/* 7. Progresión de bugs por wave */}
            <Card dark={dark} lastUpdated={lastUpdated}
              className="xl:col-span-2"
              title="Progresión de Bugs por Wave"
              subtitle="Antepasado → Pasado → Actual · agrupados por similitud de título">
              <RecurringBugsChart
                recurrentBugs={recurrentBugs}
                waveTimeline={waveTimeline}
                loading={loading}
                dark={dark}
                organization={config.organization}
                project={config.project}
              />
            </Card>

            {/* 6. Tiempo de resolución */}
            <Card dark={dark} lastUpdated={lastUpdated}
              className="xl:col-span-2"
              title="Tiempo de Resolución de Bugs"
              subtitle="Min / Promedio / Máx en horas hábiles (L-V, 9am–7pm)">
              <ResolutionTimeChart
                resolutionDev={resolutionDev}
                resolutionArea={resolutionArea}
                loading={loading}
                dark={dark}
              />
            </Card>

          </div>
        )}
      </main>

      {/* Config Panel */}
      {showConfig && (
        <ConfigPanel
          onSave={handleSave}
          onClose={() => setShowConfig(false)}
          dark={dark}
        />
      )}
    </div>
  );
}
