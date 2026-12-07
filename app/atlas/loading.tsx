import { Bone, PageSkeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <section className="mx-auto flex max-w-[1240px] flex-wrap items-end justify-between gap-x-8 gap-y-5 px-4 pt-7 pb-6 sm:px-8">
        <div className="grid gap-3">
          <Bone className="h-12 w-52" />
          <Bone className="h-5 w-72 max-w-full" />
        </div>
        <div className="flex flex-wrap gap-8">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="grid gap-2">
              <Bone className="h-8 w-14" />
              <Bone className="h-4 w-16" />
            </div>
          ))}
        </div>
      </section>
      <div className="bg-mist">
        <div className="mx-auto max-w-[1240px] sm:px-8">
          <Bone className="h-[clamp(300px,48vw,540px)] rounded-none" />
        </div>
      </div>
      <main className="mx-auto max-w-[1240px] px-4 pt-7 pb-16 sm:px-8">
        <Bone className="mb-3 h-8 w-40" />
        <Bone className="mb-7 h-[60px] rounded-[10px]" />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="postcard">
              <Bone className="h-[200px] rounded-none" />
              <div className="grid gap-2.5 px-[18px] pt-4 pb-[18px]">
                <Bone className="h-3.5 w-2/5" />
                <Bone className="h-7 w-4/5" />
                <Bone className="h-4 w-3/5" />
                <Bone className="h-4 w-full" />
              </div>
            </div>
          ))}
        </div>
      </main>
    </PageSkeleton>
  );
}
