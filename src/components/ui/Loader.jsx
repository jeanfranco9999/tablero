export default function Loader({ dark, count = 3 }) {
  const skeletonClass = dark ? 'skeleton' : 'skeleton-light';

  return (
    <div className="flex flex-col gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <div className={`${skeletonClass} h-5 rounded w-1/3`} />
          <div className={`${skeletonClass} h-48 rounded-lg`} />
        </div>
      ))}
    </div>
  );
}

export function InlineLoader({ dark }) {
  const skeletonClass = dark ? 'skeleton' : 'skeleton-light';
  return (
    <div className="flex flex-col gap-3 w-full h-full">
      <div className={`${skeletonClass} h-full min-h-[200px] rounded-lg`} />
    </div>
  );
}
