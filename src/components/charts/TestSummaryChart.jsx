import { Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { TEST_STATUS_COLORS } from '../../config';
import { InlineLoader } from '../ui/Loader';

ChartJS.register(ArcElement, Tooltip, Legend);

// Agrega todos los area paths en un único total por estado
function aggregateTotals(testResultsByArea) {
  const totals = {};
  for (const area of Object.values(testResultsByArea)) {
    for (const [status, count] of Object.entries(area)) {
      totals[status] = (totals[status] || 0) + count;
    }
  }
  return totals;
}

export default function TestSummaryChart({ testResultsByArea, loading, dark, lastUpdated }) {
  if (loading) return <InlineLoader dark={dark} />;

  const totals = aggregateTotals(testResultsByArea);
  const labels = Object.keys(totals);
  const values = Object.values(totals);
  const total = values.reduce((s, v) => s + v, 0);

  const data = {
    labels,
    datasets: [{
      data: values,
      backgroundColor: labels.map(l => TEST_STATUS_COLORS[l] || '#9CA3AF'),
      borderColor: dark ? '#1f2937' : '#ffffff',
      borderWidth: 3,
      hoverOffset: 8,
    }],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '65%',
    plugins: {
      legend: {
        position: 'right',
        labels: {
          color: dark ? '#e5e7eb' : '#374151',
          font: { size: 13 },
          padding: 16,
          generateLabels: (chart) => {
            const ds = chart.data.datasets[0];
            return chart.data.labels.map((label, i) => ({
              text: `${label}  ${ds.data[i]}`,
              fillStyle: ds.backgroundColor[i],
              strokeStyle: ds.backgroundColor[i],
              hidden: false,
              index: i,
            }));
          },
        },
      },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const pct = total > 0 ? ((ctx.parsed / total) * 100).toFixed(1) : 0;
            return ` ${ctx.label}: ${ctx.parsed} (${pct}%)`;
          },
        },
      },
    },
  };

  // Contadores mapeados a los estados reales del proyecto
  const KEY_STATS = [
    { key: 'Approved',  label: 'Approved',  color: 'text-green-400' },
    { key: 'Observed',  label: 'Observed',  color: 'text-red-400'   },
    { key: 'Corrected', label: 'Corrected', color: 'text-yellow-400' },
    { key: 'Design',    label: 'Design',    color: 'text-gray-400'  },
  ];

  return (
    <div className="flex flex-col h-full">
      <div className="flex gap-3 mb-4 flex-wrap">
        <Stat label="Total" value={total} dark={dark} color="text-blue-400" />
        {KEY_STATS.map(s => (
          <Stat key={s.key} label={s.label} value={totals[s.key] || 0} dark={dark} color={s.color} />
        ))}
      </div>
      <div className="flex-1 min-h-[260px]">
        <Doughnut data={data} options={options} />
      </div>
    </div>
  );
}

function Stat({ label, value, dark, color }) {
  return (
    <div className={`flex flex-col items-center px-4 py-2 rounded-lg ${dark ? 'bg-gray-700' : 'bg-gray-100'}`}>
      <span className={`text-2xl font-bold ${color}`}>{value}</span>
      <span className={`text-xs ${dark ? 'text-gray-400' : 'text-gray-500'}`}>{label}</span>
    </div>
  );
}
