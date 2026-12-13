import { SkeletonBox } from './SkeletonBox';

export function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div role="status" aria-label="Đang tải dữ liệu" className="skeleton-stack skeleton-card">
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="skeleton-row" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: cols }, (_, col) => <SkeletonBox key={col} height={24} />)}
        </div>
      ))}
    </div>
  );
}
