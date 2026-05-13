import { useState, useEffect } from 'react';
import { Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { TEST_STATUS_COLORS } from '../../config';
import { InlineLoader } from '../ui/Loader';
import TestListPopup from '../ui/TestListPopup';

ChartJS.register(ArcElement, Tooltip, Legend);

function aggregateTotals(testResultsByArea) {
  const totals = {};
  for (const area of Object.values(testResultsByArea)) {
    for (const [status, count] of Object.entries(area)) {
      totals[status] = (totals[status] || 0) + count;
    }
  }
  return totals;
}

const KEY_STATS = [
  { key: 'Approved',  label: 'Approved',  color: 'text-green-400'  },
  { key: 'Observed',  label: 'Observed',  color: 'text-red-400'    },
  { key: 'Corrected', label: 'Corrected', color: 'text-yellow-400' },
  { key: 'Design',    label: 'Design',    color: 'text-gray-400'   },
];

export default function TestSummaryChart({
  testResultsByArea, testCases = [], loading, dark, lastUpdated, organization, project,
}) {
  const [selected, setSelected] = useState(null); // status string

  useEffect(() => { setSelected(null); }, [testResultsByArea]);

  if (loading) return <InlineLoader dark={dark} />;

  const totals = aggregateTotals(testResultsByArea);
  const labels = Object.keys(totals);
  const values = Object.values(totals);
  const total = values.reduce((s, v) => s + v, 0);

  const handleClick = (_, elements) => {
    if (!elements.length) { setSelected(null); return; }
    const status = labels[elements[0].index];
    setSelected(prev => prev === status ? null : status);
  };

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
    onClick: handleClick,
    onHover: (event, elements) => {
      event.native.target.style.cursor = elements.length ? 'pointer' : 'default';
    },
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
            return ` ${ctx.label}: ${ctx.parsed} (${pct}%) — clic para ver`;
          },
        },
      },
    },
  };

  const selectedTests = selected
    ? testCases.filter(tc => (tc.fields['System.State'] || 'Sin estado') === selected)
    : [];

  return (
    <div className="flex flex-col h-full">
      {/* Tarjetas de resumen — clicables */}
      <div className="flex gap-3 mb-4 flex-wrap">
        <Stat
          label="Total" value={total} dark={dark} color="text-blue-400"
          active={false}
        />
        {KEY_STATS.map(s => (
          <Stat
            key={s.key}
            label={s.label}
            value={totals[s.key] || 0}
            dark={dark}
            color={s.color}
            active={selected === s.key}
            onClick={() => setSelected(prev => prev === s.key ? null : s.key)}
          />
        ))}
      </div>

      <div className="flex-1 min-h-[260px]">
        <Doughnut data={data} options={options} />
      </div>

      {selected && selectedTests.length > 0 && (
        <TestListPopup
          tests={selectedTests}
          status={selected}
          product="Todos los productos"
          dark={dark}
          organization={organization}
          project={project}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}

function Stat({ label, value, dark, color, active, onClick }) {
  const base = `flex flex-col items-center px-4 py-2 rounded-lg transition-colors`;
  const bg = active
    ? dark ? 'bg-gray-600 ring-1 ring-gray-400' : 'bg-gray-200 ring-1 ring-gray-400'
    : dark ? 'bg-gray-700' : 'bg-gray-100';
  const cursor = onClick ? 'cursor-pointer hover:opacity-80' : '';

  return (
    <div className={`${base} ${bg} ${cursor}`} onClick={onClick}>
      <span className={`text-2xl font-bold ${color}`}>{value}</span>
      <span className={`text-xs ${dark ? 'text-gray-400' : 'text-gray-500'}`}>{label}</span>
    </div>
  );
}
