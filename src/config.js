// Colores por estado real de Test Case en Azure DevOps (proyecto Éxodo)
// Design    = pendiente de ejecutar
// Approved  = pasó (equivale a Passed)
// Observed  = tiene un bug encontrado
// Corrected = tenía un bug pero fue corregido
export const TEST_STATUS_COLORS = {
  'Design':          '#6B7280', // gris       — pendiente
  'Approved':        '#22C55E', // verde       — pasó
  'Observed':        '#EF4444', // rojo        — tiene bug
  'Corrected':       '#F59E0B', // ámbar       — corregido (tuvo bug)
  // Aliases/fallbacks por si hay variaciones en el proyecto
  'Passed':          '#22C55E',
  'Failed':          '#EF4444',
  'Blocked':         '#EAB308',
  'In Progress':     '#F97316',
  'Not Run':         '#6B7280',
  'Not Applicable':  '#9CA3AF',
  'Active':          '#60A5FA',
  'Closed':          '#22C55E',
  'Resolved':        '#A78BFA',
};

// Colores por tipo de bug (valores reales de Custom.Bugclassification en Azure DevOps)
export const BUG_TYPE_COLORS = {
  'Error visual':                '#F97316',
  'Error Figma':                 '#60A5FA',
  'Error en desarrollo':         '#14B8A6',
  'Error del documento de la HU':'#E879F9',
  'Sin clasificar':              '#9CA3AF',
};

// Devuelve el color de un tipo de bug, asignando uno de la paleta si no está mapeado
const _dynamicColors = {};
export function getBugTypeColor(type) {
  if (BUG_TYPE_COLORS[type]) return BUG_TYPE_COLORS[type];
  if (_dynamicColors[type]) return _dynamicColors[type];
  const used = Object.values(_dynamicColors).length;
  _dynamicColors[type] = CHART_PALETTE[used % CHART_PALETTE.length];
  return _dynamicColors[type];
}

// Paleta general para gráficos (para area paths, iteraciones, etc.)
export const CHART_PALETTE = [
  '#60A5FA', '#34D399', '#F97316', '#A78BFA',
  '#FBBF24', '#F43F5E', '#14B8A6', '#E879F9',
  '#818CF8', '#FB923C', '#4ADE80', '#F472B6',
];

export const STORAGE_KEY = 'qa_dashboard_config';

export const DEFAULT_CONFIG = {
  organization: 'CustomerCareOrg',
  project: 'Éxodo',
  pat: '',
  selectedWaves: [], // array de nombres de iteración seleccionadas
};

// Tipos de bug reconocidos (se mapean desde el campo "Bug Type" o tags)
export const BUG_TYPES = [
  'Error visual',
  'Error funcional',
  'Error de contenido',
  'Error de rendimiento',
  'Error de usabilidad',
  'Error de seguridad',
  'Otro',
];

// Threshold para considerar bugs similares (Jaccard similarity)
export const SIMILARITY_THRESHOLD = 0.5;
