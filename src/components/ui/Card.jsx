import { formatDate } from '../../utils/dateHelpers';

export default function Card({ title, subtitle, lastUpdated, children, className = '', dark }) {
  const base = dark
    ? 'bg-gray-800 border-gray-700 text-white'
    : 'bg-white border-gray-200 text-gray-900';

  return (
    <div className={`rounded-xl border shadow-lg flex flex-col ${base} ${className}`}>
      <div className="p-5 border-b border-opacity-20 border-gray-400">
        <h2 className="text-xl font-bold leading-tight">{title}</h2>
        {subtitle && (
          <p className={`text-sm mt-1 ${dark ? 'text-gray-400' : 'text-gray-500'}`}>{subtitle}</p>
        )}
        {lastUpdated && (
          <p className={`text-xs mt-1 ${dark ? 'text-gray-500' : 'text-gray-400'}`}>
            Actualizado: {formatDate(lastUpdated)}
          </p>
        )}
      </div>
      <div className="p-5 flex-1 min-h-0">
        {children}
      </div>
    </div>
  );
}
