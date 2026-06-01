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
import { extractProduct } from '../../services/azureApi';
import { InlineLoader } from '../ui/Loader';
import BugDetailModal from '../ui/BugDetailModal';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

const STATE_COLORS = {
  'New':      '#6B7280',
  'Active':   '#3B82F6',
  'Resolved': '#8B5CF6',
  'Closed':   '#22C55E',
};

const STATE_BADGE = {
  'New':      'bg-gray-500/20 text-gray-400',
  'Active':   'bg-blue-500/20 text-blue-400',
  'Resolved': 'bg-purple-500/20 text-purple-400',
  'Closed':   'bg-green-500/20 text-green-400',
};

function getStateColor(state) {
  return STATE_COLORS[state] || '#9CA3AF';
}

function buildData(bugs, mode) {
  const byProduct = {};
  const keysFound = new Set();

  for (const bug of bugs) {
    const product = extractProduct(bug.fields['System.AreaPath']);
    const key = mode === 'tipo'
      ? extractBugType(bug)
      : (bug.fields['System.State'] || 'Sin estado');
    keysFound.add(key);
    if (!byProduct[product]) byProduct[product] = {};
    byProduct[product][key] = (byProduct[product][key] || 0) + 1;
  }

  return { byProduct, keysFound: [...keysFound] };
}

export default function BugClassificationChart({ bugs, loading, dark, organization, project }) {
  const [selected, setSelected]     = useState(null); // { product, state }
  const [selectedBugId, setSelectedBugId] = useState(null);
  const mode = 'estado';

  if (loading) return <InlineLoader dark={dark} />;
  if (!bugs || bugs.length === 0) return <Empty dark={dark} />;

  const { byProduct, keysFound } = buildData(bugs, mode);
  const products = Object.keys(byProduct);
  const total    = bugs.length;

  const getColor = key => mode === 'tipo' ? getBugTypeColor(key) : getStateColor(key);

  const stateOrder = ['New', 'Active', 'Resolved', 'Closed'];
  const sortedKeys = mode === 'estado'
    ? [...keysFound].sort((a, b) => {
        const ia = stateOrder.indexOf(a);
        const ib = stateOrder.indexOf(b);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      })
    : [...keysFound].sort((a, b) => {
        const ta = products.reduce((s, p) => s + (byProduct[p][a] || 0), 0);
        const tb = products.reduce((s, p) => s + (byProduct[p][b] || 0), 0);
        return tb - ta;
      });

  const totalByKey = {};
  for (const key of sortedKeys) {
    totalByKey[key] = products.reduce((s, p) => s + (byProduct[p][key] || 0), 0);
  }

  const datasets = sortedKeys.map(key => ({
    label: key,
    data: products.map(p => byProduct[p][key] || 0),
    backgroundColor: getColor(key),
    borderRadius: 4,
    borderSkipped: false,
  }));

  const handleClick = (_, elements) => {
    if (!elements.length) { setSelected(null); return; }
    const { datasetIndex, index } = elements[0];
    const product = products[index];
    const state   = sortedKeys[datasetIndex];
    setSelected(prev =>
      prev?.product === product && prev?.state === state ? null : { product, state }
    );
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: 'y',
    onClick: handleClick,
    onHover: (event, elements) => {
      event.native.target.style.cursor = elements.length ? 'pointer' : 'default';
    },
    scales: {
      x: {
        stacked: true,
        grid: { color: dark ? '#374151' : '#e5e7eb' },
        ticks: { color: dark ? '#9CA3AF' : '#6B7280', font: { size: 12 } },
      },
      y: {
        stacked: true,
        grid: { display: false },
        ticks: { color: dark ? '#e5e7eb' : '#374151', font: { size: 13 } },
      },
    },
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          color: dark ? '#e5e7eb' : '#374151',
          font: { size: 12 },
          padding: 12,
        },
      },
      tooltip: {
        callbacks: {
          label: ctx => ` ${ctx.dataset.label}: ${ctx.parsed.x}`,
          footer: items => `Total producto: ${items.reduce((s, i) => s + i.parsed.x, 0)}`,
        },
      },
    },
  };

  const shortLabel = key => mode === 'tipo'
    ? key.replace('Error de ', '').replace('Error ', '')
    : key;

  const selectedBugs = selected
    ? bugs.filter(b =>
        extractProduct(b.fields['System.AreaPath']) === selected.product &&
        (b.fields['System.State'] || 'Sin estado') === selected.state
      )
    : [];

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Resumen */}
      <div className="flex flex-wrap gap-2">
        <div className={`flex flex-col items-center px-3 py-2 rounded-lg ${dark ? 'bg-gray-700' : 'bg-gray-100'}`}>
          <span className="text-2xl font-bold text-blue-400">{total}</span>
          <span className={`text-xs ${dark ? 'text-gray-400' : 'text-gray-500'}`}>Total bugs</span>
        </div>
        {sortedKeys.map(key => (
          <div key={key}
            className={`flex flex-col items-center px-3 py-2 rounded-lg ${dark ? 'bg-gray-700' : 'bg-gray-100'}`}>
            <span className="text-2xl font-bold" style={{ color: getColor(key) }}>
              {totalByKey[key]}
            </span>
            <span className={`text-xs text-center leading-tight ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
              {shortLabel(key)}
            </span>
          </div>
        ))}
      </div>

      {/* Gráfico */}
      <div style={{ height: Math.max(220, products.length * 48) }}>
        <Bar data={{ labels: products, datasets }} options={options} />
      </div>

      {selected && selectedBugs.length > 0 && (
        <BugListPopup
          bugs={selectedBugs}
          product={selected.product}
          state={selected.state}
          stateColor={getStateColor(selected.state)}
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

function BugListPopup({ bugs, product, state, stateColor, dark, onBugClick, onClose }) {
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
            <span className="text-sm font-bold" style={{ color: stateColor }}>{state}</span>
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
            const title  = bug.fields['System.Title'] || `Bug #${bug.id}`;
            const state  = bug.fields['System.State'];
            const badge  = STATE_BADGE[state] || STATE_BADGE['New'];
            return (
              <button key={bug.id} onClick={() => onBugClick(bug.id)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-xs text-left transition-colors
                  ${dark
                    ? 'bg-gray-700 hover:bg-gray-600 text-gray-200'
                    : 'bg-gray-50 hover:bg-gray-100 border border-gray-100 text-gray-700'}`}>
                <span className="break-words flex-1 leading-snug">{title}</span>
                <div className="flex items-center gap-2 shrink-0">
                  {state && (
                    <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${badge}`}>{state}</span>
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

function Empty({ dark }) {
  return (
    <div className={`flex items-center justify-center h-48 rounded-lg
      ${dark ? 'bg-gray-700 text-gray-400' : 'bg-gray-50 text-gray-500'}`}>
      <p className="text-sm">No hay bugs en el periodo seleccionado</p>
    </div>
  );
}
