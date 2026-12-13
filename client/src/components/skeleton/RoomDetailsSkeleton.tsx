import { SkeletonBox } from './SkeletonBox';

export function RoomDetailsSkeleton() {
  return (
    <div className="container" role="status" aria-label="Đang tải chi tiết phòng">
      <div className="breadcrumb"><SkeletonBox width="35%" /></div>
      <div className="detail-layout">
        <div className="detail-main">
          <SkeletonBox aspectRatio="16 / 10" />
          <div className="skeleton-row">
            {[1, 2, 3, 4].map(i => <SkeletonBox key={i} aspectRatio="4 / 3" />)}
          </div>
          <SkeletonBox width="75%" height={32} />
          <SkeletonBox />
          <SkeletonBox width="85%" />
          <div className="skeleton-row">
            {Array.from({ length: 8 }, (_, i) => <SkeletonBox key={i} height={36} />)}
          </div>
        </div>
        <div className="skeleton-card skeleton-stack">
          <SkeletonBox width="60%" height={32} />
          <SkeletonBox height={72} />
          <SkeletonBox height={44} />
          <SkeletonBox height={44} />
        </div>
      </div>
    </div>
  );
}
