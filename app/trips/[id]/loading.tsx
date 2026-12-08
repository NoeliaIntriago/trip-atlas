import { Bone, PageSkeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <div className="relative h-[320px] animate-pulse bg-mist-strong motion-reduce:animate-none">
        <div className="absolute inset-x-0 bottom-0 pb-7">
          <div className="mx-auto grid max-w-[1240px] gap-3 px-4 sm:px-8">
            <Bone className="h-4 w-20 bg-surface/70" />
            <Bone className="h-5 w-72 max-w-full bg-surface/70" />
            <Bone className="h-12 w-96 max-w-full bg-surface/70" />
          </div>
        </div>
      </div>
      <main className="mx-auto flex max-w-[1240px] flex-wrap gap-10 px-4 pt-7 pb-16 sm:px-8">
        <div className="grid min-w-0 flex-[3_1_560px] content-start gap-5">
          <Bone className="h-5 w-full max-w-[60ch]" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="grid grid-cols-[28px_minmax(0,1fr)] gap-3.5">
              <Bone className="size-7 rounded-full" />
              <div className="grid gap-2 border-b border-line pb-5">
                <Bone className="h-6 w-40" />
                <Bone className="h-4 w-56" />
              </div>
            </div>
          ))}
        </div>
        <div className="grid flex-[2_1_340px] content-start gap-4">
          <Bone className="h-[300px] rounded-[10px]" />
          <div className="grid grid-cols-3 gap-3">
            {[0, 1, 2].map((i) => (
              <Bone key={i} className="h-20 rounded-lg" />
            ))}
          </div>
        </div>
      </main>
    </PageSkeleton>
  );
}
