const WORK_START = 9;   // 9:00 AM
const WORK_END   = 19;  // 7:00 PM

// Calcula horas hábiles entre dos fechas (L-V, 9am–7pm)
export function workingHoursBetween(dateStart, dateEnd) {
  if (!dateStart || !dateEnd) return null;
  const s = new Date(dateStart);
  const e = new Date(dateEnd);
  if (e < s) return null;   // fecha de cierre anterior a creación — dato inválido
  if (e.getTime() === s.getTime()) return 0; // creado y cerrado al mismo instante

  let totalMs = 0;
  let current = new Date(s);

  while (current < e) {
    const dow = current.getDay(); // 0=Dom, 6=Sab
    if (dow !== 0 && dow !== 6) {
      const dayStart = new Date(current);
      dayStart.setHours(WORK_START, 0, 0, 0);
      const dayEnd = new Date(current);
      dayEnd.setHours(WORK_END, 0, 0, 0);

      const winStart = Math.max(current.getTime(), dayStart.getTime(), s.getTime());
      const winEnd   = Math.min(dayEnd.getTime(), e.getTime());

      if (winEnd > winStart) totalMs += winEnd - winStart;
    }
    // Avanzar al siguiente día laborable a las 9am
    current.setDate(current.getDate() + 1);
    current.setHours(WORK_START, 0, 0, 0);
  }

  return totalMs / (1000 * 60 * 60); // horas decimales sin redondear
}

// Calcula estadísticas de resolución (min, avg, max) de un array de horas
export function resolutionStats(hours) {
  const valid = hours.filter(h => h !== null && h >= 0);
  if (valid.length === 0) return { min: null, avg: null, max: null, count: 0 };
  const min = Math.min(...valid);
  const max = Math.max(...valid);
  const avg = valid.reduce((s, h) => s + h, 0) / valid.length;
  return { min, avg, max, count: valid.length };
}

// Devuelve la fecha de resolución efectiva: ResolvedDate si existe, sino ClosedDate
function resolvedOrClosed(bug) {
  return bug.fields['Microsoft.VSTS.Common.ResolvedDate']
      || bug.fields['Microsoft.VSTS.Common.ClosedDate']
      || null;
}

// Convierte severidad "3 - Medium" → peso numérico (Critical vale más)
function severityWeight(severity) {
  if (!severity) return 2;
  const n = parseInt(severity);
  if (isNaN(n)) return 2;
  return Math.max(1, 5 - n); // 1-Critical→4, 2-High→3, 3-Medium→2, 4-Low→1
}

// Score de eficiencia: promedio de (peso × puntos / horas) por bug individual
// Evita penalizar a quien resuelve más bugs al no acumular horas en el denominador
function calcScore(items) {
  const valid = items.filter(i => i.hours !== null && i.hours > 0);
  if (valid.length === 0) return 0;
  const scores = valid.map(i =>
    (severityWeight(i.severity) * Math.max(i.devTime || 0, 1)) / i.hours
  );
  const avg = scores.reduce((s, v) => s + v, 0) / scores.length;
  return Math.round(avg * 10) / 10;
}

// Agrupa bugs por desarrollador y calcula estadísticas + score de eficiencia
// Recibe TODOS los bugs del wave; distingue total asignado vs resueltos (con fecha de cierre)
export function resolutionByDeveloper(bugs) {
  const devMap = {}; // dev → { total: n, items: [{hours, severity, devTime}] }
  for (const bug of bugs) {
    const assignedTo = bug.fields['System.AssignedTo']?.displayName || 'Sin asignar';
    const created  = bug.fields['System.CreatedDate'];
    const closed   = resolvedOrClosed(bug);
    const hours    = workingHoursBetween(created, closed);
    const severity = bug.fields['Microsoft.VSTS.Common.Severity'];
    const devTime  = bug.fields['Custom.Pointsforbugfixedinstory'] ?? 0;

    if (!devMap[assignedTo]) devMap[assignedTo] = { total: 0, items: [] };
    devMap[assignedTo].total += 1;
    devMap[assignedTo].items.push({ hours, severity, devTime });
  }

  return Object.entries(devMap).map(([dev, { total, items }]) => ({
    label: dev,
    total,                                    // bugs asignados (todos)
    ...resolutionStats(items.map(i => i.hours)), // count = resueltos con fecha
    score: calcScore(items),
  }))
  .filter(e => e.count > 0)
  .sort((a, b) => b.score - a.score);
}

// Agrupa bugs por area path y calcula estadísticas + score de eficiencia
// Recibe TODOS los bugs del wave; distingue total asignado vs resueltos
export function resolutionByAreaPath(bugs) {
  const areaMap = {}; // area → { total: n, devMap: {dev: [items]} }
  for (const bug of bugs) {
    const area    = bug.fields['System.AreaPath'] || 'Sin área';
    const label   = area.split('\\').pop();
    const dev     = bug.fields['System.AssignedTo']?.displayName || 'Sin asignar';
    const created = bug.fields['System.CreatedDate'];
    const closed  = resolvedOrClosed(bug);
    const hours   = workingHoursBetween(created, closed);
    const severity = bug.fields['Microsoft.VSTS.Common.Severity'];
    const devTime  = bug.fields['Custom.Pointsforbugfixedinstory'] ?? 0;

    if (!areaMap[label]) areaMap[label] = { total: 0, devMap: {} };
    areaMap[label].total += 1;
    if (!areaMap[label].devMap[dev]) areaMap[label].devMap[dev] = [];
    areaMap[label].devMap[dev].push({ hours, severity, devTime });
  }

  return Object.entries(areaMap).map(([label, { total, devMap }]) => {
    const allItems  = Object.values(devMap).flat();
    const devScores = Object.values(devMap).map(items => calcScore(items));
    const avgScore  = devScores.length > 0
      ? Math.round((devScores.reduce((s, v) => s + v, 0) / devScores.length) * 10) / 10
      : 0;

    return {
      label,
      total,
      ...resolutionStats(allItems.map(i => i.hours)),
      score: avgScore,
    };
  })
  .filter(e => e.count > 0)
  .sort((a, b) => b.score - a.score);
}

// Formato de fecha legible
export function formatDate(isoString) {
  if (!isoString) return '—';
  return new Date(isoString).toLocaleDateString('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateShort(isoString) {
  if (!isoString) return '—';
  return new Date(isoString).toLocaleDateString('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
