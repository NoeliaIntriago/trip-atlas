import type { ComponentProps } from "react";
import { Icon } from "@/components/ui/Icon";
import { inputClass } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** shadcn/ui NativeSelect: the browser's own select, so phones keep their own picker. */
function NativeSelect({ className, ...props }: ComponentProps<"select">) {
  return (
    <div
      data-slot="native-select-wrapper"
      className={cn("group/native-select relative w-full has-[select:disabled]:opacity-50", className)}
    >
      <select
        data-slot="native-select"
        className={cn(inputClass, "cursor-pointer appearance-none pr-9 disabled:opacity-100")}
        {...props}
      />
      <Icon
        name="chevron"
        size={16}
        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 rotate-90 text-soft"
      />
    </div>
  );
}

function NativeSelectOption(props: ComponentProps<"option">) {
  return <option data-slot="native-select-option" {...props} />;
}

export { NativeSelect, NativeSelectOption };
