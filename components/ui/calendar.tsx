"use client";

import { useEffect, useRef, type ComponentProps } from "react";
import { DayPicker, getDefaultClassNames, type DayButton } from "react-day-picker";
import { Icon } from "@/components/ui/Icon";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** shadcn/ui Calendar (react-day-picker) in the app's colours. Days are 40px circles. */
function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  captionLayout = "label",
  components,
  ...props
}: ComponentProps<typeof DayPicker>) {
  const d = getDefaultClassNames();
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      captionLayout={captionLayout}
      className={cn("group/calendar [--cell-size:40px]", className)}
      classNames={{
        root: cn("w-fit", d.root),
        months: cn("relative flex flex-col gap-4 md:flex-row", d.months),
        month: cn("flex w-full flex-col gap-3", d.month),
        nav: cn("absolute inset-x-0 top-0 flex w-full items-center justify-between gap-1", d.nav),
        button_previous: cn(
          buttonVariants({ variant: "ghost", size: "icon" }),
          "size-(--cell-size) min-h-0 p-0 aria-disabled:opacity-50",
          d.button_previous,
        ),
        button_next: cn(
          buttonVariants({ variant: "ghost", size: "icon" }),
          "size-(--cell-size) min-h-0 p-0 aria-disabled:opacity-50",
          d.button_next,
        ),
        month_caption: cn("flex h-(--cell-size) w-full items-center justify-center px-(--cell-size)", d.month_caption),
        dropdowns: cn("flex h-(--cell-size) w-full items-center justify-center gap-1.5", d.dropdowns),
        dropdown_root: cn(
          "relative rounded-md border-[1.5px] border-input has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
          d.dropdown_root,
        ),
        dropdown: cn("absolute inset-0 cursor-pointer bg-popover opacity-0", d.dropdown),
        caption_label: cn(
          "font-extrabold capitalize select-none",
          captionLayout === "label" ? "text-[15px]" : "flex h-8 items-center gap-1 pr-1.5 pl-2 text-sm",
          d.caption_label,
        ),
        month_grid: cn("w-full border-collapse", d.month_grid),
        weekdays: cn("flex", d.weekdays),
        weekday: cn("flex-1 text-[13px] font-normal text-soft capitalize select-none", d.weekday),
        week: cn("mt-1 flex w-full", d.week),
        day: cn("group/day relative aspect-square size-(--cell-size) p-0 text-center select-none", d.day),
        today: cn("font-extrabold text-primary", d.today),
        outside: cn("text-soft opacity-60", d.outside),
        disabled: cn("text-soft opacity-40", d.disabled),
        hidden: cn("invisible", d.hidden),
        ...classNames,
      }}
      components={{
        Root: ({ className, rootRef, ...props }) => (
          <div data-slot="calendar" ref={rootRef} className={className} {...props} />
        ),
        Chevron: ({ className, orientation }) => (
          <Icon
            name={orientation === "left" ? "left" : "chevron"}
            size={orientation === "down" ? 14 : 18}
            className={cn(orientation === "down" && "rotate-90 text-soft", className)}
          />
        ),
        DayButton: CalendarDayButton,
        ...components,
      }}
      {...props}
    />
  );
}

function CalendarDayButton({ className, day, modifiers, ...props }: ComponentProps<typeof DayButton>) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (modifiers.focused) ref.current?.focus();
  }, [modifiers.focused]);
  return (
    <button
      ref={ref}
      type="button"
      data-day={day.isoDate}
      data-selected={modifiers.selected || undefined}
      className={cn(
        "relative mx-auto grid size-[38px] cursor-pointer place-items-center rounded-full text-[15px] leading-none tabular-nums hover:bg-mist-strong focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-not-allowed disabled:hover:bg-transparent data-selected:bg-primary data-selected:font-extrabold data-selected:text-primary-foreground",
        className,
      )}
      {...props}
    />
  );
}

export { Calendar, CalendarDayButton };
