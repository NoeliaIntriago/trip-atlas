import { EditorSkeleton, PageSkeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <EditorSkeleton />
    </PageSkeleton>
  );
}
