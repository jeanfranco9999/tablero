import { useState } from 'react';
import { InlineLoader } from '../ui/Loader';

const WAVE_ROLES  = ['Antepasado', 'Pasado', 'Actual'];
const ROLE_COLORS = ['text-gray-400', 'text-gray-300', 'text-blue-400'];
const RING_COLORS = ['ring-gray-600', 'ring-gray-500', 'ring-blue-500'];

// Paleta de colores para los grupos con patrón
const PATTERN_PALETTE = [
  { bg: '#F97316', light: 'rgba(249,115,22,0.15)', border: 'rgba(249,115,22,0.4)', text: '#fff' },
  { bg: '#A78BFA', light: 'rgba(167,139,250,0.15)', border: 'rgba(167,139,250,0.4)', text: '#fff' },
  { bg: '#34D399', light: 'rgba(52,211,153,0.15)',  border: 'rgba(52,211,153,0.4)',  text: '#fff' },
  { bg: '#F43F5E', light: 'rgba(244,63,94,0.15)',   border: 'rgba(244,63,94,0.4)',   text: '#fff' },
  { bg: '#FBBF24', light: 'rgba(251,191,36,0.15)',  border: 'rgba(251,191,36,0.4)',  text: '#000' },
  { bg: '#60A5FA', light: 'rgba(96,165,250,0.15)',  border: 'rgba(96,165,250,0.4)',  text: '#fff' },
  { bg: '#E879F9', light: 'rgba(232,121,249,0.15)', border: 'rgba(232,121,249,0.4)', text: '#fff' },
  { bg: '#14B8A6', light: 'rgba(20,184,166,0.15)',  border: 'rgba(20,184,166,0.4)',  text: '#fff' },
];

export default function RecurringBugsChart({
  recurrentBugs = [], waveTimeline = [], loading, dark, organization, project,
}) {
  const [selectedIdx, setSelectedIdx] = useState(null);

  if (loading) return <InlineLoader dark={dark} />;
  if (!waveTimeline.length) return <NoDateRange dark={dark} />;

  // Asignar un color fijo a cada grupo con patrón (aparece en 2+ waves)
  const patternGroups = recurrentBugs.filter(b => Object.keys(b.waveCounts).length > 1);
  const colorMap = {};
  patternGroups.forEach((b, i) => {
    colorMap[b.label] = PATTERN_PALETTE[i % PATTERN_PALETTE.length];
  });

  // Resumen por wave
  const summaries = waveTimeline.map(wave => {
    const bugsInWave  = recurrentBugs.filter(b => (b.waveCounts[wave] || 0) > 0);
    const patternBugs = bugsInWave.filter(b => colorMap[b.label]);
    const total       = bugsInWave.reduce((s, b) => s + (b.waveCounts[wave] || 0), 0);
    return { wave, bugsInWave, patternBugs, total };
  });

  const azureUrl = (id) =>
    `https://dev.azure.com/${encodeURIComponent(organization)}/${encodeURIComponent(project)}/_workitems/edit/${id}`;

  return (
    <div className="space-y-4">
      {/* Leyenda de patrones */}
      {patternGroups.length > 0 && (
        <div className="flex flex-wrap gap-2 px-1">
          {patternGroups.map(b => {
            const c = colorMap[b.label];
            return (
              <span key={b.label}
                className="flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-full"
                style={{ backgroundColor: c.light, border: `1px solid ${c.border}`, color: c.bg }}>
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: c.bg }} />
                {b.label}
              </span>
            );
          })}
        </div>
      )}

      {/* Fila de círculos */}
      <div className="flex items-start justify-around gap-2">
        {summaries.map((s, i) => (
          <button
            key={s.wave}
            onClick={() => setSelectedIdx(selectedIdx === i ? null : i)}
            className={`flex-1 flex flex-col items-center gap-2 p-3 rounded-xl transition-all
              ${selectedIdx === i
                ? (dark ? 'bg-gray-700' : 'bg-gray-100')
                : (dark ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50')}`}
          >
            <span className={`text-xs font-bold uppercase tracking-wide ${ROLE_COLORS[i]}`}>
              {WAVE_ROLES[i]}
            </span>
            <span className={`text-xs opacity-60 ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
              {s.wave}
            </span>

            {/* Círculo principal */}
            <span className={`flex items-center justify-center w-16 h-16 rounded-full ring-2
              text-2xl font-bold transition-all
              ${RING_COLORS[i]}
              ${dark ? 'bg-gray-800 text-white' : 'bg-white text-gray-900'}
              ${selectedIdx === i ? 'scale-110' : ''}`}>
              {s.total}
            </span>

            {/* Puntos de color por patrón */}
            {s.patternBugs.length > 0 ? (
              <div className="flex items-center gap-1 flex-wrap justify-center">
                {s.patternBugs.map(b => {
                  const c = colorMap[b.label];
                  return (
                    <span key={b.label}
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: c.bg }}
                      title={b.label}
                    />
                  );
                })}
              </div>
            ) : (
              <span className={`text-xs ${dark ? 'text-gray-600' : 'text-gray-400'}`}>
                sin patrón
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Línea de progresión */}
      <div className="flex items-center px-12 -mt-1">
        <div className={`flex-1 h-px ${dark ? 'bg-gray-600' : 'bg-gray-300'} opacity-40`} />
        <span className={`px-2 text-xs ${dark ? 'text-gray-600' : 'text-gray-400'}`}>→</span>
        <div className={`flex-1 h-px ${dark ? 'bg-gray-600' : 'bg-gray-300'} opacity-40`} />
        <span className={`px-2 text-xs ${dark ? 'text-gray-600' : 'text-gray-400'}`}>→</span>
        <div className={`flex-1 h-px ${dark ? 'bg-gray-600' : 'bg-gray-300'} opacity-40`} />
      </div>

      {/* Panel de detalle */}
      {selectedIdx !== null && (
        <WaveDetail
          summary={summaries[selectedIdx]}
          role={WAVE_ROLES[selectedIdx]}
          roleColor={ROLE_COLORS[selectedIdx]}
          colorMap={colorMap}
          dark={dark}
          azureUrl={azureUrl}
        />
      )}

      {recurrentBugs.length === 0 && (
        <p className={`text-center text-xs py-2 ${dark ? 'text-gray-500' : 'text-gray-400'}`}>
          Sin bugs en los 3 waves analizados
        </p>
      )}
    </div>
  );
}

function WaveDetail({ summary, role, roleColor, colorMap, dark, azureUrl }) {
  const patternBugs = summary.bugsInWave.filter(b => colorMap[b.label]);
  const uniqueBugs  = summary.bugsInWave.filter(b => !colorMap[b.label]);

  return (
    <div className={`rounded-xl border p-4 space-y-3
      ${dark ? 'bg-gray-700/60 border-gray-600' : 'bg-gray-50 border-gray-200'}`}>

      <div className="flex items-center justify-between">
        <div>
          <span className={`text-xs font-bold uppercase tracking-wide ${roleColor}`}>{role}</span>
          <span className={`ml-2 text-xs ${dark ? 'text-gray-400' : 'text-gray-500'}`}>{summary.wave}</span>
        </div>
        <span className={`text-xs ${dark ? 'text-gray-500' : 'text-gray-400'}`}>
          {summary.total} bug{summary.total !== 1 ? 's' : ''}
        </span>
      </div>

      {patternBugs.length > 0 && (
        <div className="space-y-1.5">
          <p className={`text-xs font-semibold ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
            Con patrón
          </p>
          {patternBugs.map((bug, i) => (
            <BugRow key={i} bug={bug} wave={summary.wave} color={colorMap[bug.label]} azureUrl={azureUrl} />
          ))}
        </div>
      )}

      {uniqueBugs.length > 0 && (
        <div className="space-y-1.5">
          {patternBugs.length > 0 && (
            <p className={`text-xs font-semibold ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
              Solo en este wave
            </p>
          )}
          {uniqueBugs.map((bug, i) => (
            <BugRow key={i} bug={bug} wave={summary.wave} color={null} azureUrl={azureUrl} dark={dark} />
          ))}
        </div>
      )}
    </div>
  );
}

function extractDetail(title) {
  const idx = title.lastIndexOf(' - ');
  return idx > 2 ? title.slice(idx + 3).trim() : title;
}

function BugRow({ bug, wave, color, azureUrl, dark }) {
  const [expanded, setExpanded] = useState(false);
  const count   = bug.waveCounts[wave] || 0;
  const items   = bug.waveIds?.[wave] || [];
  const hasMany = items.length > 1;
  const first   = items[0];

  const rowStyle = color
    ? { backgroundColor: color.light, border: `1px solid ${color.border}` }
    : {};

  const header = (
    <div
      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs
        ${hasMany ? 'cursor-pointer' : ''}
        ${!color ? (dark ? 'bg-gray-700/50 border border-gray-600' : 'bg-white border border-gray-100') : ''}
        ${hasMany ? (dark ? 'hover:bg-gray-600/60' : 'hover:bg-gray-100/80') : ''}`}
      style={rowStyle}
      onClick={hasMany ? (e) => { e.preventDefault(); setExpanded(v => !v); } : undefined}
    >
      <div className="flex items-start gap-2 flex-1">
        {color && (
          <span className="mt-0.5 w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color.bg }} />
        )}
        <span className={`break-words ${color ? '' : (dark ? 'text-gray-300' : 'text-gray-700')}`}
          style={color ? { color: color.bg } : {}}>
          {bug.fullLabel ?? bug.label}
        </span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {count > 1 && (
          <span className={`font-bold ${dark ? 'text-white' : 'text-gray-900'}`}>×{count}</span>
        )}
        {!hasMany && first && (
          <span className="text-xs opacity-50">#{first.id}</span>
        )}
        {hasMany && (
          <span className={`text-xs opacity-60 select-none ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
            {expanded ? '▲' : '▼'}
          </span>
        )}
      </div>
    </div>
  );

  return (
    <div>
      {!hasMany && first
        ? <a href={azureUrl(first.id)} target="_blank" rel="noopener noreferrer"
            className="block hover:opacity-75 transition-opacity">{header}</a>
        : header
      }
      {hasMany && expanded && (
        <div className={`mt-1 ml-4 space-y-1 border-l-2 pl-3
          ${dark ? 'border-gray-600' : 'border-gray-200'}`}>
          {items.map(item => (
            <a key={item.id} href={azureUrl(item.id)} target="_blank" rel="noopener noreferrer"
              className={`flex items-start gap-2 px-2 py-1.5 rounded text-xs transition-opacity hover:opacity-75
                ${dark ? 'hover:bg-gray-700/40' : 'hover:bg-gray-100'}`}>
              <span className={`shrink-0 mt-0.5 opacity-50 ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
                #{item.id}
              </span>
              <span className={`break-words ${dark ? 'text-gray-300' : 'text-gray-700'}`}>
                {extractDetail(item.title)}
              </span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

function NoDateRange({ dark }) {
  return (
    <div className={`flex flex-col items-center justify-center h-48 gap-2 rounded-lg
      ${dark ? 'bg-gray-700 text-gray-400' : 'bg-gray-50 text-gray-500'}`}>
      <p className="text-sm">Selecciona un rango de fechas</p>
      <p className="text-xs opacity-70">Se necesita un rango para calcular los 3 waves</p>
    </div>
  );
}
