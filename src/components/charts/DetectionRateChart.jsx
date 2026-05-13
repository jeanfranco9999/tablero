import { useMemo } from 'react';
import { extractProduct } from '../../services/azureApi';
import { InlineLoader } from '../ui/Loader';

function calcRates(testResultsByArea, bugs) {
  const bugsByProduct = {};
  for (const bug of bugs) {
    const p = extractProduct(bug.fields['System.AreaPath']);
    bugsByProduct[p] = (bugsByProduct[p] || 0) + 1;
  }

  const rows = [];
  for (const [product, states] of Object.entries(testResultsByArea)) {
    const total    = Object.values(states).reduce((s, n) => s + n, 0);
    const executed = total - (states['Design'] || 0);
    if (executed === 0) continue;
    const bugCount = bugsByProduct[product] || 0;
    rows.push({ product, executed, bugCount, rate: bugCount / executed });
  }
  return rows.sort((a, b) => b.rate - a.rate);
}

function barColor(rate) {
  if (rate >= 0.6) return '#EF4444';
  if (rate >= 0.3) return '#F59E0B';
  return '#22C55E';
}

export default function DetectionRateChart({ testResultsByArea, bugs, loading, dark }) {
  const data = useMemo(
    () => calcRates(testResultsByArea || {}, bugs || []),
    [testResultsByArea, bugs]
  );

  if (loading) return <InlineLoader dark={dark} />;
  if (!data.length) return <EmptyState dark={dark} />;

  const maxRate = Math.max(...data.map(d => d.rate), 0.01);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        {data.map(({ product, executed, bugCount, rate }) => {
          const barPct  = Math.round((rate / maxRate) * 100);
          const ratePct = Math.round(rate * 100);
          const color   = barColor(rate);

          return (
            <div key={product}
              className={`rounded-xl px-5 py-4 border
                ${dark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}>
              <div className="flex items-center gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between mb-2">
                    <p className={`font-semibold text-sm ${dark ? 'text-white' : 'text-gray-800'}`}>
                      {product}
                    </p>
                    <span className={`text-xs ml-2 flex-shrink-0 ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
                      {bugCount} bug{bugCount !== 1 ? 's' : ''} / {executed} TC ejecutados
                    </span>
                  </div>

                  <div className={`relative h-5 rounded-full overflow-hidden ${dark ? 'bg-gray-700' : 'bg-gray-100'}`}>
                    {rate > 0 && (
                      <div
                        className="h-full rounded-full flex items-center justify-end pr-2 transition-all duration-700"
                        style={{ width: `${Math.max(barPct, 8)}%`, backgroundColor: color }}
                      >
                        {barPct >= 25 && (
                          <span className="text-white text-xs font-bold">{ratePct}%</span>
                        )}
                      </div>
                    )}
                    {(rate === 0 || barPct < 25) && (
                      <span
                        className={`absolute top-1/2 -translate-y-1/2 text-xs font-bold
                          ${dark ? 'text-gray-300' : 'text-gray-600'}`}
                        style={{ left: rate === 0 ? '6px' : `calc(${Math.max(barPct, 8)}% + 6px)` }}
                      >
                        {ratePct}%
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Leyenda */}
      <div className={`flex gap-5 text-xs ${dark ? 'text-gray-500' : 'text-gray-400'}`}>
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-green-500 inline-block" /> Bajo (&lt;30%)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-yellow-500 inline-block" /> Medio (30–60%)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> Alto (&gt;60%)
        </span>
      </div>
    </div>
  );
}

function EmptyState({ dark }) {
  return (
    <div className={`flex items-center justify-center h-48 rounded-lg
      ${dark ? 'bg-gray-700 text-gray-400' : 'bg-gray-50 text-gray-500'}`}>
      <p className="text-sm">No hay datos suficientes para calcular la tasa</p>
    </div>
  );
}
