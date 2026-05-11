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

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

const STATE_COLORS = {
  'New':      '#6B7280',
  'Active':   '#3B82F6',
  'Resolved': '#8B5CF6',
  'Closed':   '#22C55E',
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

export default function BugClassificationChart({ bugs, loading, dark }) {
  const mode = 'estado';

  if (loading) return <InlineLoader dark={dark} />;
  if (!bugs || bugs.length === 0) return <Empty dark={dark} />;

  const { byProduct, keysFound } = buildData(bugs, mode);
  const products = Object.keys(byProduct);
  const total    = bugs.length;

  const getColor = key => mode === 'tipo' ? getBugTypeColor(key) : getStateColor(key);

  // Ordenar estados en el orden lógico del flujo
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

  // Totales para el resumen superior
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

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: 'y',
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
