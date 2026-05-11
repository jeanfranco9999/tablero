import BugsByProductChart from './BugsByProductChart';
import Card from '../ui/Card';

function VariationBadge({ current, previous, dark }) {
  if (!previous || previous === 0) return null;
  const pct = Math.round(((current - previous) / previous) * 100);
  const isUp = pct > 0;
  const isDown = pct < 0;

  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-sm font-semibold
      ${isUp
        ? (dark ? 'bg-red-900/50 text-red-300' : 'bg-red-100 text-red-700')
        : isDown
          ? (dark ? 'bg-green-900/50 text-green-300' : 'bg-green-100 text-green-700')
          : (dark ? 'bg-gray-700 text-gray-300' : 'bg-gray-100 text-gray-600')
      }`}>
      {isUp ? '↑' : isDown ? '↓' : '='} {Math.abs(pct)}%
    </span>
  );
}

export default function BugsComparisonSection({
  currentBugs, previousBugs, currentWave, previousWave,
  loading, dark, lastUpdated, organization, project,
}) {
  return (
    <div className="contents">
      {/* Wave anterior */}
      <Card
        dark={dark}
        title={`Bugs — Wave Anterior`}
        subtitle={previousWave || 'Wave anterior'}
        lastUpdated={lastUpdated}
      >
        <BugsByProductChart
          bugs={previousBugs}
          loading={loading}
          dark={dark}
          waveName={previousWave || 'Wave anterior'}
          organization={organization}
          project={project}
        />
      </Card>

      {/* Wave actual */}
      <Card
        dark={dark}
        title="Bugs — Wave Actual"
        subtitle={
          <span className="flex items-center gap-2">
            {currentWave}
            <VariationBadge
              current={currentBugs?.length || 0}
              previous={previousBugs?.length || 0}
              dark={dark}
            />
          </span>
        }
        lastUpdated={lastUpdated}
      >
        <BugsByProductChart
          bugs={currentBugs}
          loading={loading}
          dark={dark}
          waveName={currentWave || 'Wave actual'}
          organization={organization}
          project={project}
        />
      </Card>
    </div>
  );
}
