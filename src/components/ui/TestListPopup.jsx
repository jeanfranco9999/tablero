import { useState, useEffect } from 'react';
import { TEST_STATUS_COLORS } from '../../config';
import { fetchTestCaseParents, fetchWorkItemTitles } from '../../services/azureApi';

export default function TestListPopup({ tests, status, product, dark, organization, project, onClose }) {
  const [parentData, setParentData] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const fromFields = {};
      for (const tc of tests) {
        const p = tc.fields['System.Parent'];
        if (p) fromFields[tc.id] = p;
      }
      let tcParentMap = fromFields;
      if (Object.keys(fromFields).length === 0) {
        tcParentMap = await fetchTestCaseParents(tests.map(t => t.id));
      }
      const parentIds = [...new Set(Object.values(tcParentMap).filter(Boolean))];
      const parentTitles = parentIds.length > 0 ? await fetchWorkItemTitles(parentIds) : {};
      if (!cancelled) setParentData({ tcParentMap, parentTitles });
    }

    load().catch(() => {
      if (!cancelled) setParentData({ tcParentMap: {}, parentTitles: {} });
    });

    return () => { cancelled = true; };
  }, [tests]);

  const grouped = parentData ? groupByParent(tests, parentData) : [];
  const statusColor = TEST_STATUS_COLORS[status] || '#9CA3AF';
  const azureBase = organization && project
    ? `https://dev.azure.com/${organization}/${encodeURIComponent(project)}/_workitems/edit/`
    : null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className={`flex flex-col w-full max-w-lg max-h-[80vh] rounded-2xl shadow-2xl overflow-hidden
        ${dark ? 'bg-gray-800 text-white' : 'bg-white text-gray-900'}`}>

        {/* Header */}
        <div className={`flex items-center justify-between px-4 py-3 border-b shrink-0
          ${dark ? 'border-gray-700' : 'border-gray-200'}`}>
          <div>
            <span className="text-sm font-bold" style={{ color: statusColor }}>{status}</span>
            <span className={`ml-2 text-xs ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
              {product} · {tests.length} test case{tests.length !== 1 ? 's' : ''}
            </span>
          </div>
          <button
            onClick={onClose}
            className={`w-7 h-7 flex items-center justify-center rounded-lg text-lg transition-colors
              ${dark ? 'hover:bg-gray-700 text-gray-400' : 'hover:bg-gray-100 text-gray-500'}`}
          >
            ×
          </button>
        </div>

        {/* Body */}
        {!parentData ? (
          <div className={`flex items-center justify-center p-8 text-sm ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
            Cargando épicas...
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-3 space-y-4">
            {grouped.map(({ parentId, parentInfo, items }) => (
              <div key={parentId ?? 'none'}>
                <div className={`flex items-center gap-1.5 text-xs font-semibold px-2 py-1.5 mb-1.5 rounded
                  ${dark ? 'bg-gray-700/60 text-gray-300' : 'bg-gray-100 text-gray-600'}`}>
                  {parentInfo ? (
                    <>
                      <span className={`shrink-0 px-1.5 py-0.5 rounded text-xs font-medium
                        ${dark ? 'bg-gray-600 text-gray-300' : 'bg-gray-200 text-gray-500'}`}>
                        {parentInfo.type}
                      </span>
                      <span className="truncate" title={parentInfo.title}>{parentInfo.title}</span>
                      {azureBase && (
                        <a
                          href={`${azureBase}${parentId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-auto shrink-0 font-mono opacity-40 hover:opacity-100 hover:text-blue-400 transition-opacity"
                          onClick={e => e.stopPropagation()}
                        >
                          #{parentId}
                        </a>
                      )}
                    </>
                  ) : (
                    <span className="opacity-60">Sin épica / Sin tarea asignada</span>
                  )}
                </div>

                <div className="space-y-1 pl-2">
                  {items.map(tc => {
                    const title = tc.fields['System.Title'] || `Test Case #${tc.id}`;
                    const inner = (
                      <>
                        <span className="break-words flex-1 leading-snug" title={title}>{title}</span>
                        <span className={`shrink-0 font-mono text-xs opacity-40 ${azureBase ? 'group-hover:opacity-70 group-hover:text-blue-400 transition-opacity' : ''}`}>
                          #{tc.id}
                        </span>
                        {azureBase && (
                          <svg className="shrink-0 w-3 h-3 opacity-0 group-hover:opacity-50 transition-opacity" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5">
                            <path d="M2 10L10 2M10 2H5M10 2v5" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        )}
                      </>
                    );
                    const cls = `group w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs text-left transition-colors
                      ${dark
                        ? 'bg-gray-700 hover:bg-gray-600 text-gray-200'
                        : 'bg-gray-50 hover:bg-gray-100 border border-gray-100 text-gray-700'}`;
                    return azureBase ? (
                      <a key={tc.id} href={`${azureBase}${tc.id}`} target="_blank" rel="noopener noreferrer" className={cls}>
                        {inner}
                      </a>
                    ) : (
                      <div key={tc.id} className={cls}>{inner}</div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function groupByParent(tests, { tcParentMap, parentTitles }) {
  const groups = {};
  for (const tc of tests) {
    const parentId = tcParentMap[tc.id] ?? null;
    const key = parentId ?? 'none';
    if (!groups[key]) groups[key] = { parentId, items: [] };
    groups[key].items.push(tc);
  }
  return Object.values(groups)
    .map(g => ({
      ...g,
      parentInfo: g.parentId != null ? (parentTitles[g.parentId] ?? null) : null,
    }))
    .sort((a, b) => {
      if (a.parentId === null) return 1;
      if (b.parentId === null) return -1;
      return (a.parentInfo?.title ?? '').localeCompare(b.parentInfo?.title ?? '');
    });
}
