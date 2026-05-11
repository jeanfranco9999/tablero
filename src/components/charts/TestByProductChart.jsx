import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { TEST_STATUS_COLORS } from '../../config';
import { InlineLoader } from '../ui/Loader';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

const STATUS_ORDER = ['Passed', 'In Progress', 'Approved', 'Designed', 'Blocked', 'Failed', 'Not Applicable', 'Not Run'];

export default function TestByProductChart({ testResultsByArea, loading, dark }) {
  if (loading) return <InlineLoader dark={dark} />;

  const areas = Object.keys(testResultsByArea);
  if (areas.length === 0) {
    return <EmptyState dark={dark} />;
  }

  // Recopila todos los estados presentes
  const allStatuses = [...new Set(
    Object.values(testResultsByArea).flatMap(a => Object.keys(a))
  )].sort((a, b) => STATUS_ORDER.indexOf(a) - STATUS_ORDER.indexOf(b));

  // Labels más cortos (último segmento del area path)
  const labels = areas.map(a => a.split('\\').pop());

  const datasets = allStatuses.map(status => ({
    label: status,
    data: areas.map(a => testResultsByArea[a][status] || 0),
    backgroundColor: TEST_STATUS_COLORS[status] || '#9CA3AF',
    borderRadius: 3,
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
        position: 'top',
        labels: {
          color: dark ? '#e5e7eb' : '#374151',
          font: { size: 12 },
          padding: 12,
        },
      },
      tooltip: {
        callbacks: {
          label: (ctx) => ` ${ctx.dataset.label}: ${ctx.parsed.x}`,
        },
      },
    },
  };

  const height = Math.max(300, areas.length * 52);

  return (
    <div style={{ height }}>
      <Bar data={{ labels, datasets }} options={options} />
    </div>
  );
}

function EmptyState({ dark }) {
  return (
    <div className={`flex items-center justify-center h-48 rounded-lg
      ${dark ? 'bg-gray-700 text-gray-400' : 'bg-gray-50 text-gray-500'}`}>
      <p className="text-sm">Sin datos de test cases para este wave</p>
    </div>
  );
}
