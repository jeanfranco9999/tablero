import { useState, useEffect, useRef } from 'react';

export default function ProductFilter({
  products = [],
  selected = [],
  onChange,
  dark,
  disabled,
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

  const selectAll = () => onChange([]);          // [] = todos
  const clearAll  = () => onChange(products);    // todos marcados = todos excluidos

  // selected vacío = "Todos" (sin filtro); si hay items = solo esos
  const allSelected = selected.length === 0;
  const label = disabled
    ? 'Sin datos'
    : allSelected
      ? 'Todos los productos'
      : selected.length === 1
        ? selected[0]
        : `${selected.length} productos`;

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
        onClick={() => !disabled && products.length > 0 && setOpen(o => !o)}
        disabled={disabled || products.length === 0}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm
          outline-none transition-colors min-w-[170px] max-w-[240px]
          ${disabled || products.length === 0
            ? 'opacity-50 cursor-not-allowed ' + base
            : base + ' hover:border-blue-500 cursor-pointer'
          }`}
      >
        {/* Icono filtro */}
        <svg className="w-4 h-4 flex-shrink-0 opacity-60" fill="none"
          viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2a1 1 0 01-.293.707L13 13.414V19a1 1 0 01-.553.894l-4 2A1 1 0 017 21v-7.586L3.293 6.707A1 1 0 013 6V4z" />
        </svg>

        <span className="flex-1 text-left truncate">{label}</span>

        {!allSelected && (
          <span className="flex-shrink-0 px-1.5 py-0.5 rounded-full bg-blue-600
            text-white text-xs font-bold">
            {selected.length}
          </span>
        )}

        <svg
          className={`w-4 h-4 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          fill="none" viewBox="0 0 24 24" stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* ── Dropdown ── */}
      {open && products.length > 0 && (
        <div className={`absolute right-0 top-full mt-1 z-50 rounded-xl border shadow-2xl
          w-64 overflow-hidden ${dropdownBg}`}>

          {/* Acciones rápidas */}
          <div className={`flex gap-2 px-3 py-2 border-b
            ${dark ? 'border-gray-700' : 'border-gray-100'}`}>
            <button
              onClick={selectAll}
              className="text-xs text-blue-500 hover:text-blue-400 font-medium"
            >
              Todos
            </button>
            <span className={`text-xs ${dark ? 'text-gray-600' : 'text-gray-300'}`}>·</span>
            <button
              onClick={clearAll}
              className={`text-xs font-medium
                ${dark ? 'text-gray-400 hover:text-gray-200' : 'text-gray-500 hover:text-gray-700'}`}
            >
              Ninguno
            </button>
            <span className={`ml-auto text-xs ${dark ? 'text-gray-500' : 'text-gray-400'}`}>
              {allSelected ? products.length : selected.length}/{products.length}
            </span>
          </div>

          {/* Lista */}
          <div className="overflow-y-auto max-h-64">
            {[...products].sort().map(product => {
              const isChecked = allSelected || selected.includes(product);
              return (
                <label
                  key={product}
                  className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors
                    ${isChecked
                      ? (dark ? 'bg-blue-900/40' : 'bg-blue-50')
                      : (dark ? 'hover:bg-gray-700' : 'hover:bg-gray-50')
                    }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => toggle(product)}
                    className="w-4 h-4 rounded accent-blue-500 flex-shrink-0"
                  />
                  <span className={`text-sm font-medium truncate flex-1
                    ${isChecked
                      ? 'text-blue-400'
                      : (dark ? 'text-gray-200' : 'text-gray-800')
                    }`}>
                    {product}
                  </span>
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
          <div className={`px-3 py-2 border-t
            ${dark ? 'border-gray-700' : 'border-gray-100'}`}>
            <button
              onClick={() => setOpen(false)}
              className="w-full py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700
                text-white text-sm font-semibold transition-colors"
            >
              Aplicar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
