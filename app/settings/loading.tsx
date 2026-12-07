import { Bone, PageSkeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <main className="mx-auto grid max-w-[720px] gap-6 px-4 pt-7 pb-16 sm:px-8">
        <Bone className="h-11 w-48" />
        <Bone className="h-6 w-24" />
        <Bone className="size-[72px] rounded-full" />
        {[0, 1].map((i) => (
          <div key={i} className="grid gap-2">
            <Bone className="h-4 w-28" />
            <Bone className="h-11" />
          </div>
        ))}
        <Bone className="h-11 w-48 rounded-full" />
      </main>
    </PageSkeleton>
  );
}
