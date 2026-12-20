import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { PageContainer } from "@/components/ui/PageContainer";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageContainer width="narrow" className="grid gap-6 pt-7 pb-16">
        <Skeleton className="h-11 w-48" />
        <Skeleton className="h-6 w-24" />
        <Skeleton className="size-[72px] rounded-full" />
        {[0, 1].map((i) => (
          <div key={i} className="grid gap-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-11" />
          </div>
        ))}
        <Skeleton className="h-11 w-48 rounded-full" />
      </PageContainer>
    </PageSkeleton>
  );
}
