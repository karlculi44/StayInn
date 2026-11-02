import Skeleton, { SkeletonTheme } from "react-loading-skeleton";
import "react-loading-skeleton/dist/skeleton.css";

export default function RoomsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <SkeletonTheme
      baseColor="rgba(128, 128, 128, 0.15)"
      highlightColor="rgba(128, 128, 128, 0.28)"
    >
      <div
        aria-busy="true"
        aria-label="Loading rooms"
        role="status"
        className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5"
      >
        {Array.from({ length: count }, (_, index) => (
          <div
            key={index}
            className="flex h-full flex-col overflow-hidden rounded-2xl border border-black/10 bg-white shadow-sm"
          >
            <div className="aspect-4/3 overflow-hidden">
              <Skeleton height="100%" borderRadius={0} className="block" containerClassName="block h-full leading-none" />
            </div>
            <div className="flex flex-1 flex-col p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="w-1/2">
                  <Skeleton width="50%" height={12} />
                  <Skeleton height={28} className="mt-2" />
                </div>
                <Skeleton width={80} height={24} borderRadius={999} />
              </div>
              <div className="mt-4 flex-1">
                <Skeleton count={3} />
              </div>
              <div className="mt-5 border-t border-black/10 pt-4">
                <Skeleton width="40%" />
                <Skeleton width="55%" />
              </div>
            </div>
            <div className="flex gap-2 border-t border-black/10 p-4">
              <Skeleton height={40} borderRadius={12} containerClassName="flex-1" />
              <Skeleton height={40} borderRadius={12} containerClassName="flex-1" />
            </div>
          </div>
        ))}
      </div>
    </SkeletonTheme>
  );
}
