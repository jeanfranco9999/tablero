import { useState, useEffect, useRef } from 'react';

function formatDate(iso) {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
}

export default function WaveSelector({
  iterations = [],
  selected = [],
  onChange,
  dark,
  disabled,   // true solo si no hay credenciales configuradas
  loading,    // true mientras carga la lista de iteraciones
  onRetry,    // callback para reintentar la carga
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const toggle = (name) => {
    const next = selected.includes(name)
      ? selected.filter(n => n !== name)
      : [...selected, name];
    onChange(next);
  };

  const selectAll = () => onChange(iterations.map(i => i.name));
  const clearAll  = () => onChange([]);

  const sorted = [...iterations].reverse();

  const label = disabled
    ? 'Sin credenciales'
    : loading
      ? 'Cargando iteraciones…'
      : selected.length === 0
        ? 'Seleccionar iteraciones…'
        : selected.length === 1
          ? selected[0]
          : `${selected.length} iteraciones`;

  const base = dark
    ? 'bg-gray-700 border-gray-600 text-white'
    : 'bg-white border-gray-300 text-gray-900';

  const dropdownBg = dark
    ? 'bg-gray-800 border-gray-700'
    : 'bg-white border-gray-200';

  return (
    <div ref={ref} className="relative">

      {/* ── Trigger ── */}
      <button
        onClick={() => !disabled && setOpen(o => !o)}
        disabled={disabled}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm
          outline-none transition-colors min-w-[190px] max-w-[270px]
          ${disabled
            ? 'opacity-50 cursor-not-allowed ' + base
            : base + ' hover:border-blue-500 cursor-pointer'
          }`}
      >
        {loading && (
          <svg className="w-4 h-4 animate-spin flex-shrink-0 text-blue-400"
            fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10"
              stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor"
              d="M4 12a8 8 0 018-8v8z" />
          </svg>
        )}
        <span className="flex-1 text-left truncate">{label}</span>
        {!loading && selected.length > 0 && (
          <span className="flex-shrink-0 px-1.5 py-0.5 rounded-full bg-blue-600 text-white text-xs font-bold">
            {selected.length}
          </span>
        )}
        {!loading && (
          <svg
            className={`w-4 h-4 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
            fill="none" viewBox="0 0 24 24" stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        )}
      </button>

      {/* ── Dropdown ── */}
      {open && (
        <div className={`absolute right-0 top-full mt-1 z-50 rounded-xl border shadow-2xl
          w-72 overflow-hidden ${dropdownBg}`}>

          {/* Estado: cargando */}
          {loading && (
            <div className={`flex flex-col items-center gap-2 py-8 px-4 text-center
              ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
              <svg className="w-8 h-8 animate-spin text-blue-500" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10"
                  stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
              </svg>
              <p className="text-sm">Cargando iteraciones…</p>
            </div>
          )}

          {/* Estado: sin datos (error o vacío) */}
          {!loading && iterations.length === 0 && (
            <div className={`flex flex-col items-center gap-3 py-8 px-4 text-center
              ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
              <svg className="w-8 h-8 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                  d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-sm">No se pudieron cargar las iteraciones.</p>
              <p className={`text-xs ${dark ? 'text-gray-500' : 'text-gray-400'}`}>
                Verifica tu PAT y los datos de configuración.
              </p>
              {onRetry && (
                <button
                  onClick={() => { onRetry(); setOpen(false); }}
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700
                    text-white text-sm font-medium transition-colors"
                >
                  Reintentar
                </button>
              )}
            </div>
          )}

          {/* Estado: lista normal */}
          {!loading && iterations.length > 0 && (
            <>
              {/* Acciones rápidas */}
              <div className={`flex gap-2 px-3 py-2 border-b
                ${dark ? 'border-gray-700' : 'border-gray-100'}`}>
                <button
                  onClick={selectAll}
                  className="text-xs text-blue-500 hover:text-blue-400 font-medium"
                >
                  Seleccionar todo
                </button>
                <span className={`text-xs ${dark ? 'text-gray-600' : 'text-gray-300'}`}>·</span>
                <button
                  onClick={clearAll}
                  className={`text-xs font-medium
                    ${dark ? 'text-gray-400 hover:text-gray-200' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  Limpiar
                </button>
                <span className={`ml-auto text-xs ${dark ? 'text-gray-500' : 'text-gray-400'}`}>
                  {selected.length}/{iterations.length}
                </span>
              </div>

              {/* Lista */}
              <div className="overflow-y-auto max-h-72">
                {sorted.map(iter => {
                  const isChecked = selected.includes(iter.name);
                  const dateRange = iter.startDate
                    ? `${formatDate(iter.startDate)}${iter.finishDate ? ' – ' + formatDate(iter.finishDate) : ''}`
                    : null;

                  return (
                    <label
                      key={iter.id}
                      className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors
                        ${isChecked
                          ? (dark ? 'bg-blue-900/40' : 'bg-blue-50')
                          : (dark ? 'hover:bg-gray-700' : 'hover:bg-gray-50')
                        }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggle(iter.name)}
                        className="w-4 h-4 rounded accent-blue-500 flex-shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-medium truncate
                          ${isChecked
                            ? 'text-blue-400'
                            : (dark ? 'text-gray-200' : 'text-gray-800')
                          }`}>
                          {iter.name}
                        </p>
                        {dateRange && (
                          <p className={`text-xs ${dark ? 'text-gray-500' : 'text-gray-400'}`}>
                            {dateRange}
                          </p>
                        )}
                      </div>
                      {isChecked && (
                        <svg className="w-4 h-4 text-blue-500 flex-shrink-0"
                          fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round"
                            strokeWidth={2.5} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </label>
                  );
                })}
              </div>

              {/* Footer */}
              {selected.length > 0 && (
                <div className={`px-3 py-2 border-t
                  ${dark ? 'border-gray-700' : 'border-gray-100'}`}>
                  <button
                    onClick={() => setOpen(false)}
                    className="w-full py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700
                      text-white text-sm font-semibold transition-colors"
                  >
                    Aplicar ({selected.length} seleccionadas)
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
