import axios from 'axios';

let apiClient  = null;
let authToken  = null;
let orgProject = '';

export function createApiClient(organization, project, pat) {
  authToken  = btoa(`:${pat}`);
  orgProject = `${organization}/${encodeURIComponent(project)}`;
  apiClient  = axios.create({
    baseURL: `/azure-api/${organization}/${project}`,
    headers: {
      Authorization: `Basic ${authToken}`,
      'Content-Type': 'application/json',
    },
    timeout: 30000,
  });
  return apiClient;
}

// Obtiene detalle del bug + imágenes de todas las fuentes posibles
export async function getBugDetail(id) {
  const fields = [
    'System.Id', 'System.Title', 'System.State',
    'System.AreaPath', 'System.AssignedTo', 'System.CreatedDate',
    'System.Description', 'Microsoft.VSTS.TCM.ReproSteps',
  ].join(',');

  const [itemRes, relRes] = await Promise.all([
    getClient().get(`/_apis/wit/workitems/${id}?fields=${fields}&api-version=7.0`),
    getClient().get(`/_apis/wit/workitems/${id}?$expand=relations&api-version=7.0`),
  ]);

  const relations = relRes.data.relations || [];
  const IMAGE_EXT = /\.(png|jpe?g|gif|webp|bmp)$/i;

  // 1. Imágenes pegadas en descripción/repro steps (/_apis/wit/attachments/{guid})
  const desc  = itemRes.data.fields['System.Description'] || '';
  const repro = itemRes.data.fields['Microsoft.VSTS.TCM.ReproSteps'] || '';
  const descAttachmentUrls = extractWitAttachmentUrls(desc + repro);

  // 2. Archivos adjuntos directos al work item (rel = AttachedFile)
  const fileAttachmentUrls = relations
    .filter(r => r.rel === 'AttachedFile' && IMAGE_EXT.test(r.attributes?.name || r.url))
    .map(r => r.url);

  // 3. Adjuntos de test results vinculados (vstfs o HTTP)
  const testResultInfos = relations
    .map(r => parseTestResultRelation(r.url))
    .filter(Boolean);

  const testAttachments = [];
  await Promise.all(testResultInfos.map(async ({ runId, resultId }) => {
    try {
      const { data } = await getClient().get(
        `/_apis/test/Runs/${runId}/Results/${resultId}?detailsToInclude=Iterations&api-version=7.0`
      );
      for (const iter of data.iterationDetails || []) {
        for (const att of iter.attachments || []) {
          if (IMAGE_EXT.test(att.name)) {
            // El endpoint de descarga es result-level, no iteration-level
            testAttachments.push({
              name:        att.name,
              downloadUrl: `/_apis/test/Runs/${runId}/Results/${resultId}/Attachments/${att.id}`,
            });
          }
        }
      }
    } catch { /* ignorar errores individuales */ }
  }));

  // 4. TcmResultAttachment directos: vstfs:///TestManagement/TcmResultAttachment/runId.resultId.attachmentId
  if (testAttachments.length === 0) {
    const tcmAttachmentRels = relations.filter(r =>
      r.rel === 'ArtifactLink' && (r.url || '').includes('/TcmResultAttachment/')
    );
    await Promise.all(tcmAttachmentRels.map(async r => {
      const m = r.url.match(/TcmResultAttachment\/(\d+)[.](\d+)[.](\d+)/);
      if (!m) return;
      const [, runId, resultId, attachmentId] = m;
      try {
        const { data } = await getClient().get(
          `/_apis/test/Runs/${runId}/Results/${resultId}/Attachments/${attachmentId}?api-version=7.0`
        );
        if (data?.url && IMAGE_EXT.test(data.fileName || '')) {
          testAttachments.push({ name: data.fileName, downloadUrl: data.url });
        }
      } catch { /* ignorar */ }
    }));
  }

  return {
    ...itemRes.data,
    relations,
    descAttachmentUrls,
    fileAttachmentUrls,
    testAttachments,
  };
}

// Extrae URLs de imágenes pegadas en HTML de descripción/repro steps
function extractWitAttachmentUrls(html) {
  if (!html) return [];
  const matches = [...html.matchAll(/src="([^"]+)"/gi)];
  return [...new Set(
    matches.map(m => m[1]).filter(u => u && (u.includes('/_apis/') || u.startsWith('https://')))
  )];
}

// Parsea runId y resultId de una URL de relación (HTTP o vstfs)
function parseTestResultRelation(url) {
  if (!url) return null;
  const http = url.match(/_apis\/test\/Runs\/(\d+)\/Results\/(\d+)/i);
  if (http) return { runId: http[1], resultId: http[2] };
  // TcmResult usa "." como separador (ej: TcmResult/26787.100000)
  // Excluir TcmResultAttachment que tiene un tercer segmento (26787.100000.2)
  if (url.includes('/TcmResult/') && !url.includes('/TcmResultAttachment/')) {
    const vstfs = url.match(/TcmResult\/(\d+)[.;](\d+)/);
    if (vstfs) return { runId: vstfs[1], resultId: vstfs[2] };
  }
  return null;
}

// Descarga un adjunto como blob URL, manejando URLs absolutas y relativas
export async function fetchAttachmentAsBlob(src, forceMime) {
  if (!authToken) throw new Error('API client not initialized');

  let proxyUrl;
  if (src.startsWith('https://dev.azure.com')) {
    proxyUrl = src.replace('https://dev.azure.com', '/azure-api');
  } else if (src.startsWith('/_apis/')) {
    proxyUrl = `/azure-api/${orgProject}${src}`;
  } else {
    proxyUrl = src;
  }

  // Usamos arraybuffer para preservar el tipo MIME real del archivo.
  // responseType:'blob' a veces devuelve application/octet-stream via proxy
  // y el browser no lo renderiza como imagen.
  const response = await axios.get(proxyUrl, {
    headers: { Authorization: `Basic ${authToken}` },
    responseType: 'arraybuffer',
    timeout: 30000,
  });

  const contentType = forceMime || response.headers['content-type'] || mimeFromFilename(src);
  const blob = new Blob([response.data], { type: contentType });
  return URL.createObjectURL(blob);
}

function mimeFromFilename(name = '') {
  const ext = name.split('.').pop()?.toLowerCase();
  const map = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp' };
  return map[ext] || 'image/png';
}

export { mimeFromFilename };

function getClient() {
  if (!apiClient) throw new Error('API client not initialized.');
  return apiClient;
}

// Normaliza separadores de path a backslash y quita el inicial
export function normalizePath(s) {
  return (s || '').replace(/\//g, '\\').replace(/^\\+/, '');
}

// Extrae el nombre del producto desde el area path
// Éxodo\ARIA [CCW] → ARIA [CCW]
// Éxodo\ARIA [CCW]\SubArea → ARIA [CCW]  (nivel 2 siempre es el producto)
export function extractProduct(areaPath) {
  if (!areaPath) return 'Sin área';
  const parts = normalizePath(areaPath).split('\\').filter(Boolean);
  // parts[0] = nombre del proyecto (Éxodo), parts[1] = producto
  return parts.length > 1 ? parts[1] : parts[0];
}

// ─── Iterations ────────────────────────────────────────────────────────
export async function getIterations() {
  const { data } = await getClient().get(
    `/_apis/wit/classificationnodes/iterations?$depth=10&api-version=7.0`
  );
  return flattenIterations(data);
}

function flattenIterations(rootNode) {
  // La API devuelve como raíz el nodo contenedor "Iteration"
  // cuyo path es \ProjectName\Iteration.
  // Los Work Items usan paths SIN ese segmento: ProjectName\Loop 10.
  // Construimos los paths limpiando el nodo raíz.

  const rawRoot = normalizePath(rootNode.path || '');
  // rawRoot = "Éxodo\Iteration" → projectName = "Éxodo"
  const projectName = rawRoot.split('\\')[0] || rootNode.name;

  const items = [];

  function traverse(node, parentPath) {
    const cleanPath = parentPath ? `${parentPath}\\${node.name}` : node.name;
    items.push({
      id: node.id,
      name: node.name,
      path: cleanPath,
      startDate: node.attributes?.startDate || null,
      finishDate: node.attributes?.finishDate || null,
    });
    if (node.children) {
      for (const child of node.children) {
        traverse(child, cleanPath);
      }
    }
  }

  // Saltar el nodo raíz "Iteration" y empezar desde sus hijos
  // usando el nombre del proyecto como base del path
  if (rootNode.children) {
    for (const child of rootNode.children) {
      traverse(child, projectName);
    }
  }

  return items;
}

// ─── Work Items via WIQL ────────────────────────────────────────────────

// Ejecuta WIQL y devuelve los work items completos con los campos necesarios
async function queryWorkItems(wiqlQuery, fields = DEFAULT_FIELDS) {
  const { data } = await getClient().post(
    `/_apis/wit/wiql?api-version=7.0`,
    { query: wiqlQuery }
  );

  const ids = (data.workItems || []).map(w => w.id);
  if (ids.length === 0) return [];

  return fetchWorkItemDetails(ids, fields);
}

const DEFAULT_FIELDS = [
  'System.Id',
  'System.Title',
  'System.State',
  'System.AreaPath',
  'System.IterationPath',
  'System.AssignedTo',
  'System.CreatedDate',
  'Microsoft.VSTS.Common.ResolvedDate',
  'Microsoft.VSTS.Common.ClosedDate',
  'System.Tags',
  'System.WorkItemType',
  'Custom.Bugclassification',
  'Custom.BugType',
  'Microsoft.VSTS.Common.Severity',
  'Custom.Pointsforbugfixedinstory',
].join(',');

async function fetchWorkItemDetails(ids, fields = DEFAULT_FIELDS) {
  if (ids.length === 0) return [];
  const chunks = chunkArray(ids, 200);
  let all = [];
  for (const chunk of chunks) {
    const { data } = await getClient().get(
      `/_apis/wit/workitems?ids=${chunk.join(',')}&fields=${fields}&api-version=7.0`
    );
    all = all.concat(data.value || []);
  }
  return all;
}

// ─── Test Cases ────────────────────────────────────────────────────────
// iterationPaths: string | string[]
//   - Un path raíz ("Éxodo") → UNDER  (scope proyecto, solo para filtro de fecha)
//   - Un path hoja  ("Éxodo\Loop 10") → =
//   - Varios paths  → IN ('Éxodo\Loop 9','Éxodo\Loop 10')  igual que Azure DevOps
// dateRange: { start: 'YYYY-MM-DD', end: 'YYYY-MM-DD' } | null
export async function getTestCasesByIteration(iterationPaths, dateRange = null) {
  const paths = Array.isArray(iterationPaths) ? iterationPaths : [iterationPaths];
  const dateFilter = buildDateFilter('System.ChangedDate', dateRange);
  const iterFilter = buildIterationFilter(paths);

  const wiql = `SELECT [System.Id],[System.State],[System.AreaPath]
    FROM WorkItems
    WHERE [System.WorkItemType] = 'Test Case'
    AND ${iterFilter}
    ${dateFilter}
    ORDER BY [System.AreaPath]`;

  return queryWorkItems(wiql, 'System.Id,System.Title,System.State,System.AreaPath,System.IterationPath,System.Parent');
}

export async function fetchWorkItemTitles(ids) {
  if (!ids || ids.length === 0) return {};
  const items = await fetchWorkItemDetails(ids, 'System.Id,System.Title,System.WorkItemType');
  const result = {};
  for (const item of items) {
    result[item.id] = {
      title: item.fields['System.Title'] || `#${item.id}`,
      type: item.fields['System.WorkItemType'] || 'Work Item',
    };
  }
  return result;
}

// Devuelve { tcId: parentId } usando System.Parent si existe,
// o la relación Hierarchy-Reverse como fallback.
// Prioridad para elegir el parent cuando hay varios candidatos.
// Menor número = más prioritario. Bug tiene la menor prioridad.
const PARENT_TYPE_PRIORITY = { Task: 0, 'User Story': 1, Feature: 2, Epic: 3, Bug: 99 };
const PARENT_REL_TYPES = new Set([
  'System.LinkTypes.Hierarchy-Reverse',
  'Microsoft.VSTS.Common.TestedBy-Forward',
  'Microsoft.VSTS.Common.TestedBy-Reverse',
]);

export async function fetchTestCaseParents(testCaseIds) {
  if (!testCaseIds || testCaseIds.length === 0) return {};
  const chunks = chunkArray(testCaseIds, 200);
  let all = [];
  for (const chunk of chunks) {
    const { data } = await getClient().get(
      `/_apis/wit/workitems?ids=${chunk.join(',')}&$expand=Relations&api-version=7.0`
    );
    all = all.concat(data.value || []);
  }

  // Paso 1: recopilar TODOS los IDs candidatos por test case
  const tcCandidates = {}; // tcId → Set<relatedId>
  const allCandidateIds = new Set();

  for (const item of all) {
    const fieldParent = item.fields?.['System.Parent'];
    if (fieldParent) {
      // System.Parent ya es jerarquía directa — no necesita desempate
      tcCandidates[item.id] = new Set([fieldParent]);
      allCandidateIds.add(fieldParent);
      continue;
    }
    const ids = new Set();
    for (const rel of item.relations || []) {
      if (!PARENT_REL_TYPES.has(rel.rel)) continue;
      const m = rel.url.match(/workitems\/(\d+)/i);
      if (m) { ids.add(parseInt(m[1])); allCandidateIds.add(parseInt(m[1])); }
    }
    if (ids.size > 0) tcCandidates[item.id] = ids;
  }

  if (allCandidateIds.size === 0) return {};

  // Paso 2: obtener el tipo de cada candidato en una sola llamada
  const typeItems = await fetchWorkItemDetails(
    [...allCandidateIds],
    'System.Id,System.WorkItemType'
  );
  const typeMap = {}; // id → WorkItemType
  for (const wi of typeItems) {
    typeMap[wi.id] = wi.fields?.['System.WorkItemType'] || '';
  }

  // Paso 3: por cada test case, elegir el candidato con mayor prioridad (no Bug)
  const tcParentMap = {};
  for (const [tcIdStr, candidates] of Object.entries(tcCandidates)) {
    const tcId = parseInt(tcIdStr);
    const best = [...candidates].reduce((a, b) => {
      const pa = PARENT_TYPE_PRIORITY[typeMap[a]] ?? 50;
      const pb = PARENT_TYPE_PRIORITY[typeMap[b]] ?? 50;
      return pa <= pb ? a : b;
    });
    tcParentMap[tcId] = best;
  }

  return tcParentMap;
}

// Agrupa test cases por producto (área) y estado
export function groupTestCasesByProductAndState(testCases) {
  const result = {};
  for (const tc of testCases) {
    const product = extractProduct(tc.fields['System.AreaPath']);
    const state = tc.fields['System.State'] || 'Sin estado';
    if (!result[product]) result[product] = {};
    result[product][state] = (result[product][state] || 0) + 1;
  }
  return result;
}

// ─── Bugs ──────────────────────────────────────────────────────────────
export async function getBugsByIteration(iterationPaths, dateRange = null) {
  const paths = Array.isArray(iterationPaths) ? iterationPaths : [iterationPaths];
  const dateFilter = buildDateFilter('System.CreatedDate', dateRange);
  const iterFilter = buildIterationFilter(paths);

  const wiql = `SELECT [System.Id]
    FROM WorkItems
    WHERE [System.WorkItemType] = 'Bug'
    AND [Custom.BugType] IN ('Durante desarrollo en sprint', 'Durante el desarrollo de la EPIC')
    AND ${iterFilter}
    ${dateFilter}
    ORDER BY [System.CreatedDate] DESC`;

  return queryWorkItems(wiql);
}

// Construye el filtro de iteración para WIQL:
//   1 path raíz  → UNDER 'Éxodo'
//   1 path hoja  → = 'Éxodo\Loop 10'
//   N paths      → IN ('Éxodo\Loop 9','Éxodo\Loop 10')
function buildIterationFilter(paths) {
  if (paths.length === 1) {
    const op = isRootPath(paths[0]) ? 'UNDER' : '=';
    return `[System.IterationPath] ${op} '${paths[0]}'`;
  }
  const list = paths.map(p => `'${p}'`).join(', ');
  return `[System.IterationPath] IN (${list})`;
}

// Construye el filtro de fecha para WIQL
// Usa < día+1 en vez de <= día para incluir bugs creados en cualquier hora del último día
function buildDateFilter(field, dateRange) {
  if (!dateRange?.start || !dateRange?.end) return '';
  const endDate = new Date(dateRange.end + 'T00:00:00');
  endDate.setDate(endDate.getDate() + 1);
  const endExclusive = endDate.toISOString().split('T')[0];
  return `AND [${field}] >= '${dateRange.start}'
          AND [${field}] < '${endExclusive}'`;
}

// Un path es "raíz" si no contiene backslash (solo el nombre del proyecto)
// Ej: "Éxodo" → raíz → UNDER | "Éxodo\Loop 10" → hoja → =
function isRootPath(path) {
  return !normalizePath(path).includes('\\');
}

// ─── Helpers ────────────────────────────────────────────────────────────
function chunkArray(arr, size) {
  const chunks = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}
