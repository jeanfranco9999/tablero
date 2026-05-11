import { useState } from 'react';

export default function DateRangePicker({ value, onChange, dark, disabled }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value || { start: '', end: '' });

  const apply = () => {
    if (draft.start && draft.end) {
      onChange(draft);
      setOpen(false);
    }
  };

  const clear = () => {
    const empty = { start: '', end: '' };
    setDraft(empty);
    onChange(empty);
    setOpen(false);
  };

  const hasValue = value?.start && value?.end;

  const fmt = (iso) => iso
    ? new Date(iso + 'T00:00:00').toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' })
    : '';

  const label = hasValue
    ? `${fmt(value.start)} → ${fmt(value.end)}`
    : 'Filtrar por fechas';

  const base = dark ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white border-gray-300 text-gray-900';
  const panelBg = dark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200';
  const inputCls = `w-full px-3 py-2 rounded-lg border text-sm outline-none
    ${dark ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white border-gray-300 text-gray-900'}
    focus:border-blue-500`;
  const labelCls = `block text-xs font-medium mb-1 ${dark ? 'text-gray-400' : 'text-gray-500'}`;

  return (
    <div className="relative">
      <button
        onClick={() => !disabled && setOpen(o => !o)}
        disabled={disabled}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm
          outline-none transition-colors min-w-[160px]
          ${disabled ? 'opacity-50 cursor-not-allowed ' : 'hover:border-blue-500 '}${base}
          ${hasValue ? 'border-blue-500' : ''}`}
      >
        <svg className={`w-4 h-4 flex-shrink-0 ${hasValue ? 'text-blue-400' : (dark ? 'text-gray-400' : 'text-gray-400')}`}
          fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        <span className={`flex-1 text-left truncate text-xs ${hasValue ? 'text-blue-400 font-medium' : ''}`}>
          {label}
        </span>
        {hasValue && (
          <button
            onClick={e => { e.stopPropagation(); clear(); }}
            className={`text-gray-400 hover:text-red-400 transition-colors`}
            title="Quitar filtro de fechas"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </button>

      {open && (
        <div className={`absolute right-0 top-full mt-1 z-50 rounded-xl border shadow-2xl
          w-72 p-4 ${panelBg}`}>

          <p className={`text-sm font-semibold mb-3 ${dark ? 'text-gray-200' : 'text-gray-800'}`}>
            Rango de fechas
          </p>

          <div className="space-y-3">
            <div>
              <label className={labelCls}>Desde</label>
              <input
                type="date"
                value={draft.start}
                onChange={e => setDraft(d => ({ ...d, start: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Hasta</label>
              <input
                type="date"
                value={draft.end}
                min={draft.start}
                onChange={e => setDraft(d => ({ ...d, end: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>

          {/* Accesos rápidos */}
          <div className="flex flex-wrap gap-1.5 mt-3">
            {quickRanges().map(r => (
              <button
                key={r.label}
                onClick={() => setDraft({ start: r.start, end: r.end })}
                className={`px-2 py-1 rounded text-xs transition-colors
                  ${dark ? 'bg-gray-700 hover:bg-gray-600 text-gray-300' : 'bg-gray-100 hover:bg-gray-200 text-gray-600'}`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <div className="flex gap-2 mt-4">
            <button
              onClick={() => setOpen(false)}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors
                ${dark ? 'bg-gray-700 hover:bg-gray-600 text-gray-300' : 'bg-gray-100 hover:bg-gray-200 text-gray-600'}`}
            >
              Cancelar
            </button>
            <button
              onClick={apply}
              disabled={!draft.start || !draft.end}
              className="flex-1 py-2 rounded-lg text-sm font-semibold bg-blue-600
                hover:bg-blue-700 text-white transition-colors disabled:opacity-50"
            >
              Aplicar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function isoDate(d) {
  return d.toISOString().split('T')[0];
}

function quickRanges() {
  const today = new Date();
  const ranges = [];

  // Últimas 2 semanas
  const twoWeeksAgo = new Date(today);
  twoWeeksAgo.setDate(today.getDate() - 13);
  ranges.push({ label: 'Últimas 2 semanas', start: isoDate(twoWeeksAgo), end: isoDate(today) });

  // Semana actual (lun–dom)
  const dayOfWeek = today.getDay() || 7;
  const mon = new Date(today);
  mon.setDate(today.getDate() - (dayOfWeek - 1));
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  ranges.push({ label: 'Esta semana', start: isoDate(mon), end: isoDate(sun) });

  // Semana anterior
  const lastMon = new Date(mon);
  lastMon.setDate(mon.getDate() - 7);
  const lastSun = new Date(lastMon);
  lastSun.setDate(lastMon.getDate() + 6);
  ranges.push({ label: 'Semana pasada', start: isoDate(lastMon), end: isoDate(lastSun) });

  // Mes actual
  const firstMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const lastMonth  = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  ranges.push({ label: 'Este mes', start: isoDate(firstMonth), end: isoDate(lastMonth) });

  return ranges;
}
