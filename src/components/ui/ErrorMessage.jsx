export default function ErrorMessage({ message, onRetry, dark }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-4 p-8 rounded-xl border-2 border-dashed
      ${dark ? 'border-red-700 bg-red-950 text-red-300' : 'border-red-300 bg-red-50 text-red-700'}`}>
      <svg className="w-12 h-12 opacity-70" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
          d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
      </svg>
      <div className="text-center">
        <p className="font-semibold text-lg">Error al cargar datos</p>
        <p className="text-sm mt-1 opacity-80">{message}</p>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className={`px-5 py-2 rounded-lg font-medium transition-colors
            ${dark
              ? 'bg-red-700 hover:bg-red-600 text-white'
              : 'bg-red-600 hover:bg-red-700 text-white'
            }`}
        >
          Reintentar
        </button>
      )}
    </div>
  );
}
