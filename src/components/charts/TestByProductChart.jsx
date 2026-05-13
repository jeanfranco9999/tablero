import { useState, useEffect } from 'react';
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
import { extractProduct } from '../../services/azureApi';
import { InlineLoader } from '../ui/Loader';
import TestListPopup from '../ui/TestListPopup';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

const STATUS_ORDER = ['Passed', 'In Progress', 'Approved', 'Designed', 'Blocked', 'Failed', 'Not Applicable', 'Not Run'];

export default function TestByProductChart({
  testResultsByArea, testCases = [], loading, dark, organization, project,
}) {
  const [selected, setSelected] = useState(null);

  useEffect(() => { setSelected(null); }, [testResultsByArea]);

  if (loading) return <InlineLoader dark={dark} />;

  const areas = Object.keys(testResultsByArea);
  if (areas.length === 0) return <EmptyState dark={dark} />;

  const allStatuses = [...new Set(
    Object.values(testResultsByArea).flatMap(a => Object.keys(a))
  )].sort((a, b) => STATUS_ORDER.indexOf(a) - STATUS_ORDER.indexOf(b));

  const labels = areas.map(a => a.split('\\').pop());

  const datasets = allStatuses.map(status => ({
    label: status,
    data: areas.map(a => testResultsByArea[a][status] || 0),
    backgroundColor: TEST_STATUS_COLORS[status] || '#9CA3AF',
    borderRadius: 3,
    borderSkipped: false,
  }));

  const handleClick = (_, elements) => {
    if (!elements.length) { setSelected(null); return; }
    const { datasetIndex, index } = elements[0];
    const product = areas[index];
    const status = allStatuses[datasetIndex];
    setSelected(prev =>
      prev?.product === product && prev?.status === status ? null : { product, status }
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
        position: 'top',
        labels: { color: dark ? '#e5e7eb' : '#374151', font: { size: 12 }, padding: 12 },
      },
      tooltip: {
        callbacks: {
          label: (ctx) => ` ${ctx.dataset.label}: ${ctx.parsed.x}`,
          footer: () => 'Clic para ver detalle',
        },
      },
    },
  };

  const selectedTests = selected
    ? testCases.filter(tc => {
        const area = extractProduct(tc.fields['System.AreaPath'] || '');
        const state = tc.fields['System.State'] || 'Sin estado';
        return area === selected.product && state === selected.status;
      })
    : [];

  const height = Math.max(300, areas.length * 52);

  return (
    <div>
      <div style={{ height }}>
        <Bar data={{ labels, datasets }} options={options} />
      </div>

      {selected && selectedTests.length > 0 && (
        <TestListPopup
          tests={selectedTests}
          status={selected.status}
          product={selected.product}
          dark={dark}
          organization={organization}
          project={project}
          onClose={() => setSelected(null)}
        />
      )}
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
