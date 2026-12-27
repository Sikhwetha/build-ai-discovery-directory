import { Skeleton, ToolGridSkeleton } from "@/components/ui";

export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <Skeleton className="h-10 w-72" />
      <Skeleton className="mt-8 h-32 w-full" />
      <div className="mt-8">
        <ToolGridSkeleton count={9} />
      </div>
    </div>
  );
}
