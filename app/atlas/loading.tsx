import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { PageContainer } from "@/components/ui/PageContainer";
import { Card } from "@/components/ui/card";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageContainer as="section" className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 pt-7 pb-6">
        <div className="grid gap-3">
          <Skeleton className="h-12 w-52" />
          <Skeleton className="h-5 w-72 max-w-full" />
        </div>
        <div className="flex flex-wrap gap-8">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="grid gap-2">
              <Skeleton className="h-8 w-14" />
              <Skeleton className="h-4 w-16" />
            </div>
          ))}
        </div>
      </PageContainer>
      <Skeleton className="h-[clamp(300px,48vw,540px)] rounded-none" />
      <PageContainer className="pt-7 pb-16">
        <Skeleton className="mb-3 h-8 w-40" />
        <Skeleton className="mb-7 h-[60px] rounded-card" />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Card key={i}>
              <Skeleton className="h-[200px] rounded-none" />
              <div className="grid gap-2.5 px-[18px] pt-4 pb-[18px]">
                <Skeleton className="h-3.5 w-2/5" />
                <Skeleton className="h-7 w-4/5" />
                <Skeleton className="h-4 w-3/5" />
                <Skeleton className="h-4 w-full" />
              </div>
            </Card>
          ))}
        </div>
      </PageContainer>
    </PageSkeleton>
  );
}
