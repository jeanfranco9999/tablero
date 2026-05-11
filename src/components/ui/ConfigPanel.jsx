import { useState, useEffect } from 'react';
import { STORAGE_KEY, DEFAULT_CONFIG } from '../../config';
// selectedWaves se gestiona desde el WaveSelector en el header, no aquí

export default function ConfigPanel({ onSave, onClose, dark }) {
  const [form, setForm] = useState(DEFAULT_CONFIG);
  const [showPat, setShowPat] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      setForm(prev => ({ ...prev, ...saved }));
    } catch {}
  }, []);

  const handleChange = (e) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSave = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(form));
    onSave(form);
    onClose();
  };

  const inputClass = `w-full px-3 py-2 rounded-lg border text-sm outline-none transition-colors
    ${dark
      ? 'bg-gray-700 border-gray-600 text-white placeholder-gray-400 focus:border-blue-500'
      : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400 focus:border-blue-500'}`;

  const labelClass = `block text-sm font-medium mb-1 ${dark ? 'text-gray-300' : 'text-gray-700'}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className={`w-full max-w-lg rounded-2xl shadow-2xl border p-6
        ${dark ? 'bg-gray-800 border-gray-700 text-white' : 'bg-white border-gray-200 text-gray-900'}`}>

        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-bold">Configuración de Azure DevOps</h2>
            <p className={`text-sm mt-1 ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
              Conecta el dashboard con tu organización
            </p>
          </div>
          <button onClick={onClose} className={`p-2 rounded-lg hover:bg-opacity-20 hover:bg-gray-500 transition-colors`}>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className={labelClass}>Organización *</label>
            <input
              name="organization"
              value={form.organization}
              onChange={handleChange}
              placeholder="mi-organizacion"
              className={inputClass}
            />
            <p className={`text-xs mt-1 ${dark ? 'text-gray-500' : 'text-gray-400'}`}>
              dev.azure.com/<strong>{form.organization || 'organización'}</strong>/...
            </p>
          </div>

          <div>
            <label className={labelClass}>Proyecto *</label>
            <input
              name="project"
              value={form.project}
              onChange={handleChange}
              placeholder="Mi Proyecto"
              className={inputClass}
            />
          </div>

          <div className={`flex gap-2 p-3 rounded-lg text-xs
            ${dark ? 'bg-blue-900/30 text-blue-300 border border-blue-700/40'
                   : 'bg-blue-50 text-blue-700 border border-blue-200'}`}>
            <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>Las iteraciones (Loops/Sprints) se seleccionan desde el <strong>selector del header</strong> una vez conectado.</span>
          </div>

          <div>
            <label className={labelClass}>Personal Access Token (PAT) *</label>
            <div className="relative">
              <input
                name="pat"
                type={showPat ? 'text' : 'password'}
                value={form.pat}
                onChange={handleChange}
                placeholder="••••••••••••••••••••••••"
                className={`${inputClass} pr-10`}
              />
              <button
                type="button"
                onClick={() => setShowPat(!showPat)}
                className={`absolute right-3 top-1/2 -translate-y-1/2 ${dark ? 'text-gray-400' : 'text-gray-500'}`}
              >
                {showPat ? (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {/* Advertencia de seguridad */}
          <div className={`flex gap-2 p-3 rounded-lg text-xs
            ${dark ? 'bg-yellow-900/40 text-yellow-300 border border-yellow-700/40'
                   : 'bg-yellow-50 text-yellow-700 border border-yellow-200'}`}>
            <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span>El PAT se guarda en <strong>localStorage</strong> del navegador. No compartas esta sesión con otros usuarios.</span>
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <button
            onClick={onClose}
            className={`flex-1 py-2.5 rounded-lg font-medium transition-colors
              ${dark ? 'bg-gray-700 hover:bg-gray-600 text-gray-300' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'}`}
          >
            Cancelar
          </button>
          <button
            onClick={handleSave}
            disabled={!form.organization || !form.project || !form.pat || !form.currentWave}
            className="flex-1 py-2.5 rounded-lg font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Guardar y conectar
          </button>
        </div>
      </div>
    </div>
  );
}
