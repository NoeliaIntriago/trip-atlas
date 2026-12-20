/**
 * The Trip Atlas logo next to the name: a folded paper map with a trip drawn on it as an A,
 * curving up to a pin at the top, the crossbar dashed like an excursion loop. Its colours follow
 * the page theme (navy on light, light blue on dark). The app icon is a separate drawing
 * (app/icon.svg): the same map in white on a navy square.
 */
export function LogoMark({ size = 28 }: { size?: number }) {
  const map = "M6 16 L23 10 L41 16 L58 10 V50 L41 56 L23 50 L6 56 Z";
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false" className="shrink-0">
      <path d={map} fill="var(--mist)" />
      <path d={map} fill="none" stroke="var(--primary)" strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M23 10 V50 M41 16 V56" fill="none" stroke="var(--primary)" strokeOpacity="0.35" strokeWidth="2" />
      <path
        d="M15 51 Q27 39 32 21 Q37 39 49 51"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M23.5 40 Q32 35 40.5 40"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="3.2 3.2"
      />
      <circle cx="15" cy="51" r="3.6" fill="var(--pin)" stroke="var(--bg)" strokeWidth="3" />
      <circle cx="49" cy="51" r="3.6" fill="var(--pin)" stroke="var(--bg)" strokeWidth="3" />
      <path
        d="M32 22 C32 22 24.5 15.3 24.5 9.6 A7.5 7.5 0 0 1 39.5 9.6 C39.5 15.3 32 22 32 22Z"
        fill="var(--pin)"
        stroke="var(--bg)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="9.6" r="2.9" fill="var(--bg)" />
    </svg>
  );
}
