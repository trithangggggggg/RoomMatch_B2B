import { SkeletonBox } from './SkeletonBox';

export function ListingCardSkeleton() {
  return (
    <div className="skeleton-card" aria-hidden="true">
      <div className="listing-photo skeleton-box" />
      <div className="listing-copy">
        <SkeletonBox width="50%" height={22} />
        <SkeletonBox />
        <SkeletonBox width="75%" />
        <SkeletonBox height={14} />
      </div>
    </div>
  );
}

// Let the surrounding page grid position both listings and placeholders.
export function ListingGridSkeleton({ count = 6 }: { count?: number }) {
  return Array.from({ length: count }, (_, i) => <ListingCardSkeleton key={i} />);
}
