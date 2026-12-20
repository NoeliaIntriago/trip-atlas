/**
 * The app's colours for places that can't read CSS variables: the MapLibre map, the collage
 * canvas and emails. Keep them equal to the light-dark() values in app/globals.css.
 * The collage and emails are always light, whatever the page theme.
 */
export const colors = {
  white: "#ffffff",
  ink: "#111418",
  body: "#333a44",
  soft: "#5a6270",
  line: "#e3e7ee",
  mist: "#eef2f8",
  /** --primary: navy on light, light blue on dark. */
  primary: { light: "#1f3a6e", dark: "#8fb0ec" },
  pin: "#e63946",
} as const;
