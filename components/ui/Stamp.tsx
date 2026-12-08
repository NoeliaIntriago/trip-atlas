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

/** Postcard colours until trips have photos: picked from the trip id so each trip keeps its own. */
const GRADIENTS = [
  "linear-gradient(165deg,#2f7d5b,#7aa36b 45%,#c9a46a)",
  "linear-gradient(165deg,#b8361f,#e0703f 50%,#f2c48a)",
  "linear-gradient(165deg,#1f5f8b,#4d9ac0 50%,#f0c27a)",
  "linear-gradient(165deg,#3d5f77,#9cc3c9)",
  "linear-gradient(165deg,#6b4a2f,#d9a46b)",
  "linear-gradient(165deg,#24504a,#8fbfb0)",
  "linear-gradient(165deg,#4b3f72,#b490c9 55%,#f1c7a0)",
];

export function tripGradient(id: string) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return GRADIENTS[h % GRADIENTS.length];
}
