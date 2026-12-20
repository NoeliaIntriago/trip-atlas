/** A postage stamp with a country code (or "?") and a year. Paper-white in both themes. */
export function Stamp({ code, year, size = 56 }: { code: string; year?: string; size?: number }) {
  return (
    <div
      aria-hidden="true"
      className="flex rotate-[4deg] flex-col items-center justify-center border-2 border-dashed border-pin bg-white"
      style={{ width: size, height: Math.round(size * 1.14) }}
    >
      <span className="font-extrabold text-[#111418]" style={{ fontSize: Math.round(size * 0.36) }}>
        {code}
      </span>
      {year && <span className="text-[11px] text-[#5a6270]">{year}</span>}
    </div>
  );
}
