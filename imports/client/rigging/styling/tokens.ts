// All of the colors that rigging components use. To change the color scheme,
// start here.

// Colors that components offer as variants:
// - base: used as a background
// - on: legible on top of base
// - accent: legible on top of the page's background
const lightVariants = {
  primary: { base: "#0d6efd", on: "#fff", accent: "#0d6efd" },
  secondary: { base: "#6c757d", on: "#fff", accent: "#5c636a" },
  success: { base: "#198754", on: "#fff", accent: "#157347" },
  info: { base: "#0dcaf0", on: "#000", accent: "#087990" },
  warning: { base: "#ffc107", on: "#000", accent: "#997404" },
  danger: { base: "#dc3545", on: "#fff", accent: "#b02a37" },
  light: { base: "#e9ecef", on: "#000", accent: "#6c757d" },
  dark: { base: "#212529", on: "#fff", accent: "#212529" },
};

export type Color = keyof typeof lightVariants;

const darkVariants: typeof lightVariants = {
  primary: { base: "#0d6efd", on: "#fff", accent: "#6ea8fe" },
  secondary: { base: "#6c757d", on: "#fff", accent: "#a7acb1" },
  success: { base: "#198754", on: "#fff", accent: "#75b798" },
  info: { base: "#0dcaf0", on: "#000", accent: "#6edff6" },
  warning: { base: "#ffc107", on: "#000", accent: "#ffda6a" },
  danger: { base: "#dc3545", on: "#fff", accent: "#ea868f" },
  light: { base: "#ced4da", on: "#000", accent: "#f8f9fa" },
  dark: { base: "#343a40", on: "#fff", accent: "#dee2e6" },
};

const lightTokens = {
  body: "#fff",
  text: "#212529",
  mutedText: "#5c636a",
  // Behind the main content
  sunken: "#fff",
  // Things that sit on top of the page, like menus and modals
  surface: "#fff",
  // Inactive parts of controls
  inset: "#e9ecef",
  border: "#dee2e6",
  link: "#0d6efd",
  linkHover: "#0a58ca",
  code: "#d63384",
  shadow: "rgb(0 0 0 / 15%)",
  hover: "rgb(0 0 0 / 7%)",
  tooltip: "#212529",
  tooltipText: "#fff",
};

const darkTokens: typeof lightTokens = {
  body: "#212529",
  text: "#dee2e6",
  mutedText: "#adb5bd",
  sunken: "#1a1d20",
  surface: "#2b3035",
  inset: "#343a40",
  border: "#495057",
  link: "#6ea8fe",
  linkHover: "#8bb9fe",
  code: "#e685b5",
  shadow: "rgb(0 0 0 / 50%)",
  hover: "rgb(255 255 255 / 8%)",
  tooltip: "#e9ecef",
  tooltipText: "#212529",
};

function mapValues<K extends string, V, R>(
  object: Record<K, V>,
  fn: (key: K, value: V) => R,
) {
  return Object.fromEntries(
    Object.entries(object).map(([k, v]) => [k, fn(k as K, v as V)]),
  ) as Record<K, R>;
}

function declareVariables(
  tokens: typeof lightTokens,
  variants: typeof lightVariants,
) {
  return [
    ...Object.entries(tokens).map(([name, value]) => `--jr-${name}: ${value};`),
    ...Object.entries(variants).flatMap(([color, shades]) =>
      Object.entries(shades).map(
        ([shade, value]) => `--jr-${color}-${shade}: ${value};`,
      ),
    ),
  ].join("\n");
}

export const lightVariables = declareVariables(lightTokens, lightVariants);
export const darkVariables = declareVariables(darkTokens, darkVariants);

// Refer to colors through CSS variables, so that they follow the nearest
// data-theme attribute
export const tokens = mapValues(lightTokens, (name) => `var(--jr-${name})`);
export const variants = mapValues(lightVariants, (color) => ({
  base: `var(--jr-${color}-base)`,
  on: `var(--jr-${color}-on)`,
  accent: `var(--jr-${color}-accent)`,
}));

export const radius = { sm: "4px", md: "6px", lg: "8px" };

// Bigger numbers are in front
export const layers = {
  toast: 999,
  menu: 1000,
  modal: 1055,
  popover: 1070,
  tooltip: 1080,
  gridOverlay: 2000,
};
