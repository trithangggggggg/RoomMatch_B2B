import type { CSSProperties } from 'react';
import './Skeleton.css';

export function SkeletonBox({ width, height, aspectRatio }: Pick<CSSProperties, 'width' | 'height' | 'aspectRatio'>) {
  return <span aria-hidden="true" className="skeleton-box" style={{ width, height: aspectRatio ? 'auto' : height, aspectRatio }} />;
}
