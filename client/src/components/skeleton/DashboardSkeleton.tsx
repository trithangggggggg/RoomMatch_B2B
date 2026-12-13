import { SkeletonBox } from './SkeletonBox';

export function DashboardSkeleton() {
  return (
    <div className="skeleton-stack" role="status" aria-label="Đang tải tổng quan">
      <div className="skeleton-stats">
        {[1, 2, 3, 4].map(i => <SkeletonBox key={i} height={110} />)}
      </div>
      <SkeletonBox height={300} />
    </div>
  );
}
