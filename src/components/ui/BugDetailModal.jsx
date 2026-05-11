import { useState, useEffect, useRef } from 'react';
import { getBugDetail, fetchAttachmentAsBlob, mimeFromFilename } from '../../services/azureApi';

const STATE_COLORS = {
  'New':      'bg-gray-500/20 text-gray-400',
  'Active':   'bg-blue-500/20 text-blue-400',
  'Resolved': 'bg-purple-500/20 text-purple-400',
  'Closed':   'bg-green-500/20 text-green-400',
};


export default function BugDetailModal({ bugId, organization, project, dark, onClose }) {
  const [detail, setDetail]   = useState(null);
  const [images, setImages]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);
  const [zoomed, setZoomed]   = useState(null);
  const blobUrls = useRef([]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await getBugDetail(bugId);
        if (cancelled) return;

        // Recolectar todas las fuentes de imagen (sin duplicados)
        const seen = new Set();
        const allSources = [
          // 1. Imágenes pegadas en descripción / repro steps
          ...(data.descAttachmentUrls || []).map(url => ({ url, mime: null })),
          // 2. Archivos adjuntos directos al work item
          ...(data.fileAttachmentUrls || []).map(url => ({ url, mime: mimeFromFilename(url) })),
          // 3. Adjuntos de test results vinculados
          ...(data.testAttachments || []).map(att => ({ url: att.downloadUrl, mime: mimeFromFilename(att.name) })),
        ].filter(({ url }) => url && !seen.has(url) && seen.add(url));

        const resolved = await Promise.all(
          allSources.map(async ({ url, mime }) => {
            try {
              const blobUrl = await fetchAttachmentAsBlob(url, mime);
              blobUrls.current.push(blobUrl);
              return blobUrl;
            } catch {
              return null;
            }
          })
        );

        if (!cancelled) {
          setDetail(data);
          setImages(resolved.filter(Boolean));
          setLoading(false);
        }
      } catch (e) {
        if (!cancelled) {
          setError('No se pudo cargar el bug.');
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
      blobUrls.current.forEach(u => URL.revokeObjectURL(u));
      blobUrls.current = [];
    };
  }, [bugId]);

  const azureUrl = `https://dev.azure.com/${encodeURIComponent(organization)}/${encodeURIComponent(project)}/_workitems/edit/${bugId}`;
  const state   = detail?.fields['System.State'];
  const stateCs = STATE_COLORS[state] || STATE_COLORS['New'];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.75)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className={`relative flex flex-col w-full max-w-2xl max-h-[90vh] rounded-2xl shadow-2xl overflow-hidden
        ${dark ? 'bg-gray-800 text-white' : 'bg-white text-gray-900'}`}>

        {/* Header */}
        <div className={`flex items-start gap-3 p-4 border-b shrink-0
          ${dark ? 'border-gray-700' : 'border-gray-200'}`}>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className={`text-xs font-mono ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
                #{bugId}
              </span>
              {state && (
                <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${stateCs}`}>
                  {state}
                </span>
              )}
            </div>
            {detail && (
              <p className="text-sm font-semibold leading-snug">
                {detail.fields['System.Title']}
              </p>
            )}
            {detail?.fields['System.AssignedTo']?.displayName && (
              <p className={`text-xs mt-1 ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
                {detail.fields['System.AssignedTo'].displayName}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a href={azureUrl} target="_blank" rel="noopener noreferrer"
              className="text-xs text-blue-400 hover:text-blue-300 transition-colors whitespace-nowrap">
              Ver en Azure →
            </a>
            <button onClick={onClose}
              className={`w-7 h-7 flex items-center justify-center rounded-lg text-lg transition-colors
                ${dark ? 'hover:bg-gray-700 text-gray-400' : 'hover:bg-gray-100 text-gray-500'}`}>
              ×
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {loading && (
            <div className="flex flex-col items-center justify-center h-40 gap-2">
              <div className="w-6 h-6 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
              <span className={`text-sm ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
                Cargando imágenes…
              </span>
            </div>
          )}

          {error && (
            <p className="text-sm text-red-400 text-center py-8">{error}</p>
          )}

          {!loading && !error && (
            images.length > 0 ? (
              <div className="space-y-3">
                <p className={`text-xs font-semibold ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
                  {images.length} imagen{images.length !== 1 ? 'es' : ''}
                </p>
                {images.map((src, i) => (
                  <button key={i} onClick={() => setZoomed(src)}
                    className="block w-full rounded-xl overflow-hidden hover:opacity-90 transition-opacity cursor-zoom-in border border-gray-600/30 bg-black/20">
                    <img
                      src={src}
                      alt={`Captura ${i + 1}`}
                      className="w-full object-contain min-h-20"
                      onError={e => { e.currentTarget.style.display = 'none'; }}
                    />
                  </button>
                ))}
              </div>
            ) : (
              <div className={`flex flex-col items-center justify-center h-40 gap-2
                ${dark ? 'text-gray-500' : 'text-gray-400'}`}>
                <svg className="w-10 h-10 opacity-40" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                    d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <p className="text-sm">Sin imágenes en descripción ni adjuntos</p>
              </div>
            )
          )}
        </div>
      </div>

      {/* Lightbox */}
      {zoomed && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center p-6 cursor-zoom-out"
          style={{ backgroundColor: 'rgba(0,0,0,0.92)' }}
          onClick={() => setZoomed(null)}
        >
          <img src={zoomed} alt="Captura ampliada"
            className="max-w-full max-h-full object-contain rounded-xl shadow-2xl" />
        </div>
      )}
    </div>
  );
}
