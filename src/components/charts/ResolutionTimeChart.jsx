import { useState } from 'react';
import { InlineLoader } from '../ui/Loader';

const MEDAL = ['#F59E0B', '#94A3B8', '#C27B3A'];
const MEDAL_LABEL = ['1°', '2°', '3°'];

function fmtHours(h) {
  if (h === null || h === undefined) return '—';
  if (h < 1) return `${Math.round(h * 60)}m`;
  return `${Math.round(h)}h`;
}

export default function ResolutionTimeChart({ resolutionDev, resolutionArea, loading, dark }) {
  const [view, setView]       = useState('developer');
  const [blurred, setBlurred] = useState(true);

  if (loading) return <InlineLoader dark={dark} />;

  const data = view === 'developer' ? resolutionDev : resolutionArea;
  if (!data || data.length === 0) return <EmptyState dark={dark} view={view} />;

  const maxAvg = Math.max(...data.map(d => d.avg ?? 0), 1);

  return (
    <div className="flex flex-col gap-5">
      {/* Barra superior: toggle de vista + botón blur */}
      <div className="flex items-center justify-between">
      <div className={`flex rounded-lg p-1 w-fit ${dark ? 'bg-gray-700' : 'bg-gray-100'}`}>
        {[['developer', 'Por Desarrollador'], ['area', 'Por Producto']].map(([key, label]) => (
          <button key={key} onClick={() => setView(key)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all
              ${view === key
                ? 'bg-blue-600 text-white shadow'
                : dark ? 'text-gray-400 hover:text-gray-200' : 'text-gray-600 hover:text-gray-900'
              }`}>
            {label}
          </button>
        ))}
      </div>

        {/* Botón revelar / ocultar */}
        <button
          onClick={() => setBlurred(b => !b)}
          title={blurred ? 'Revelar resultados' : 'Ocultar resultados'}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all
            ${blurred
              ? 'bg-blue-600 text-white hover:bg-blue-500'
              : dark ? 'bg-gray-700 text-gray-400 hover:bg-gray-600' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}>
          {blurred ? (
            <>
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
              Revelar
            </>
          ) : (
            <>
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
              </svg>
              Ocultar
            </>
          )}
        </button>
      </div>

      {/* Ranking rows — se ocultan con blur */}
      <div className={`transition-all duration-500 ${blurred ? 'blur-md select-none pointer-events-none' : ''}`}>
      <div className="flex flex-col gap-2">
        {data.map((entry, i) => {
          const maxScore = Math.max(...data.map(d => d.score ?? 0), 1);
          const pct = Math.round(((entry.score ?? 0) / maxScore) * 100);
          const isTop = i < 3;
          const color = isTop ? MEDAL[i] : '#60A5FA';

          return (
            <div key={entry.label}
              className={`rounded-xl px-5 py-4 border transition-all
                ${dark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}
                ${i === 0 ? (dark ? 'ring-1 ring-yellow-500/40' : 'ring-1 ring-yellow-400/60') : ''}
              `}>

              <div className="flex items-center gap-4">

                {/* Posición */}
                <div className="flex-shrink-0 w-12 text-center">
                  <span className="text-2xl font-black" style={{ color }}>
                    {isTop ? MEDAL_LABEL[i] : `${i + 1}°`}
                  </span>
                </div>

                {/* Nombre + barra */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between mb-2">
                    <p className={`font-semibold truncate text-base ${dark ? 'text-white' : 'text-gray-800'}`}>
                      {entry.label}
                    </p>
                    <span className={`text-xs ml-2 flex-shrink-0 ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
                      {entry.count} {entry.count === 1 ? 'bug' : 'bugs'}
                    </span>
                  </div>

                  {/* Barra */}
                  <div className={`relative h-5 rounded-full overflow-hidden ${dark ? 'bg-gray-700' : 'bg-gray-100'}`}>
                    <div
                      className="h-full rounded-full flex items-center justify-end pr-2 transition-all duration-700"
                      style={{ width: `${Math.max(pct, 6)}%`, backgroundColor: color }}
                    >
                      {pct >= 20 && (
                        <span className="text-white text-xs font-bold">{fmtHours(entry.avg)}</span>
                      )}
                    </div>
                    {pct < 20 && (
                      <span className={`absolute left-[calc(${Math.max(pct,6)}%+6px)] top-1/2 -translate-y-1/2 text-xs font-bold ${dark ? 'text-gray-300' : 'text-gray-600'}`}>
                        {fmtHours(entry.avg)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Stats */}
                <div className="flex-shrink-0 flex gap-4 items-center pl-2">
                  <Stat label="Score" value={entry.score ?? '—'} color="text-blue-400" dark={dark} />
                  <Stat label="Avg" value={fmtHours(entry.avg)} color={dark ? 'text-gray-300' : 'text-gray-600'} dark={dark} />
                  <Stat label="Mín" value={fmtHours(entry.min)} color="text-green-500" dark={dark} />
                  <Stat label="Máx" value={fmtHours(entry.max)} color="text-orange-400" dark={dark} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Leyenda */}
      <div className={`text-xs ${dark ? 'text-gray-500' : 'text-gray-400'}`}>
        Score = Σ(peso_severidad × puntos_esfuerzo) / horas · Mayor score = mejor posición
        <span className="ml-3">Critical×4 · High×3 · Medium×2 · Low×1</span>
      </div>
      </div>
    </div>
  );
}

function Stat({ label, value, color, dark }) {
  return (
    <div className="text-center">
      <p className={`text-xs ${dark ? 'text-gray-500' : 'text-gray-400'}`}>{label}</p>
      <p className={`text-sm font-bold ${color}`}>{value}</p>
    </div>
  );
}

function EmptyState({ dark, view }) {
  return (
    <div className={`flex flex-col items-center justify-center h-48 gap-2 rounded-lg
      ${dark ? 'bg-gray-700 text-gray-400' : 'bg-gray-50 text-gray-500'}`}>
      <p className="text-sm">No hay bugs cerrados para calcular tiempos</p>
      <p className="text-xs opacity-70">
        {view === 'developer' ? 'por desarrollador' : 'por producto'}
      </p>
    </div>
  );
}
