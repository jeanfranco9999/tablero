import { useState } from 'react';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { getBugTypeColor } from '../../config';
import { extractBugType } from '../../utils/bugSimilarity';
import { InlineLoader } from '../ui/Loader';
import BugDetailModal from '../ui/BugDetailModal';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

const STATE_COLORS = {
  'New':      'bg-gray-500/20 text-gray-400',
  'Active':   'bg-blue-500/20 text-blue-400',
  'Resolved': 'bg-purple-500/20 text-purple-400',
  'Closed':   'bg-green-500/20 text-green-400',
};

function buildBugData(bugs) {
  const areaMap = {};
  for (const bug of bugs) {
    const area = (bug.fields['System.AreaPath'] || 'Sin área').split('\\').pop();
    const type = extractBugType(bug);
    if (!areaMap[area]) areaMap[area] = {};
    areaMap[area][type] = (areaMap[area][type] || 0) + 1;
  }
  return areaMap;
}

export default function BugsByProductChart({ bugs, loading, dark, waveName, organization, project }) {
  const [selected, setSelected]       = useState(null); // { product, type }
  const [selectedBugId, setSelectedBugId] = useState(null);

  if (loading) return <InlineLoader dark={dark} />;
  if (!bugs || bugs.length === 0) return <EmptyState dark={dark} />;

  const areaMap     = buildBugData(bugs);
  const areas       = Object.keys(areaMap);
  const presentTypes = [...new Set(bugs.map(b => extractBugType(b)))];

  const datasets = presentTypes.map(type => ({
    label: type,
    data: areas.map(a => areaMap[a][type] || 0),
    backgroundColor: getBugTypeColor(type),
    borderRadius: 4,
    borderSkipped: false,
  }));

  const handleClick = (_, elements) => {
    if (!elements.length) { setSelected(null); return; }
    const { datasetIndex, index } = elements[0];
    const product = areas[index];
    const type    = presentTypes[datasetIndex];
    setSelected(prev =>
      prev?.product === product && prev?.type === type ? null : { product, type }
    );
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    onClick: handleClick,
    onHover: (event, elements) => {
      event.native.target.style.cursor = elements.length ? 'pointer' : 'default';
    },
    scales: {
      x: {
        stacked: true,
        grid: { display: false },
        ticks: { color: dark ? '#e5e7eb' : '#374151', font: { size: 12 }, maxRotation: 30 },
      },
      y: {
        stacked: true,
        grid: { color: dark ? '#374151' : '#e5e7eb' },
        ticks: { color: dark ? '#9CA3AF' : '#6B7280', font: { size: 12 } },
      },
    },
    plugins: {
      legend: {
        position: 'bottom',
        labels: { color: dark ? '#e5e7eb' : '#374151', font: { size: 11 }, padding: 10 },
      },
      tooltip: {
        callbacks: {
          title:  items => items[0]?.label,
          label:  ctx   => ` ${ctx.dataset.label}: ${ctx.parsed.y}`,
          footer: items => `Total: ${items.reduce((s, i) => s + i.parsed.y, 0)} bugs`,
        },
      },
    },
  };

  const selectedBugs = selected
    ? bugs.filter(b => {
        const area = (b.fields['System.AreaPath'] || '').split('\\').pop();
        return area === selected.product && extractBugType(b) === selected.type;
      })
    : [];

  return (
    <div>
      <p className={`text-sm mb-3 font-medium ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
        {waveName} — {bugs.length} bugs totales
      </p>

      <div style={{ height: Math.max(280, areas.length * 48) }}>
        <Bar data={{ labels: areas, datasets }} options={options} />
      </div>

      {selected && selectedBugs.length > 0 && (
        <BugListPopup
          bugs={selectedBugs}
          type={selected.type}
          product={selected.product}
          dark={dark}
          onBugClick={setSelectedBugId}
          onClose={() => setSelected(null)}
        />
      )}

      {selectedBugId && (
        <BugDetailModal
          bugId={selectedBugId}
          organization={organization}
          project={project}
          dark={dark}
          onClose={() => setSelectedBugId(null)}
        />
      )}
    </div>
  );
}

function BugListPopup({ bugs, type, product, dark, onBugClick, onClose }) {
  const typeColor = getBugTypeColor(type);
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
            <span className="text-sm font-bold" style={{ color: typeColor }}>{type}</span>
            <span className={`ml-2 text-xs ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
              {product} · {bugs.length} bug{bugs.length !== 1 ? 's' : ''}
            </span>
          </div>
          <button onClick={onClose}
            className={`w-7 h-7 flex items-center justify-center rounded-lg text-lg transition-colors
              ${dark ? 'hover:bg-gray-700 text-gray-400' : 'hover:bg-gray-100 text-gray-500'}`}>
            ×
          </button>
        </div>

        {/* Lista */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {bugs.map(bug => {
            const title   = bug.fields['System.Title'] || `Bug #${bug.id}`;
            const state   = bug.fields['System.State'];
            const stateCs = STATE_COLORS[state] || STATE_COLORS['New'];
            return (
              <button key={bug.id} onClick={() => onBugClick(bug.id)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-xs text-left transition-colors
                  ${dark
                    ? 'bg-gray-700 hover:bg-gray-600 text-gray-200'
                    : 'bg-gray-50 hover:bg-gray-100 border border-gray-100 text-gray-700'}`}>
                <span className="break-words flex-1 leading-snug">{title}</span>
                <div className="flex items-center gap-2 shrink-0">
                  {state && (
                    <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${stateCs}`}>{state}</span>
                  )}
                  <span className="opacity-40 font-mono">#{bug.id}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function EmptyState({ dark }) {
  return (
    <div className={`flex items-center justify-center h-48 rounded-lg
      ${dark ? 'bg-gray-700 text-gray-400' : 'bg-gray-50 text-gray-500'}`}>
      <p className="text-sm">No se encontraron bugs para este wave</p>
    </div>
  );
}
