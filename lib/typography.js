// Global typography: the presets, how one is turned into CSS for the public
// site, and the seasonal schedule. Shared by the server (public layouts, the
// admin API) and the CRM's Apariencia screen, so the preview and the site can
// never disagree. Fonts are loaded in lib/fonts.js; the CSS rules that read
// the variables built here are in app/globals.css ("Typography presets").
//
// The site styles text through three roles, already used everywhere:
//   font-display  large headlines (h1/h2/h3, the tagline, step numbers)
//   font-serif    UI: navigation, buttons, eyebrows, labels (historical name)
//   body          everything else (inherited from <body>)
// A preset only swaps the face behind each role and tunes typographic
// properties (size factor, weight, tracking, line height, italic). Colours,
// spacing, layout and every other style stay as they are.

export const DEFAULT_PRESET = "original";
export const TYPOGRAPHY_TIMEZONE = "America/Mexico_City";

// x: the face's x-height as a fraction of its font size, measured in the
// browser from the self-hosted files. With font-size-adjust = x × scale the
// browser renders the face at exactly `scale` × the size the layout asks for,
// which lets each preset match the dimensions the layout was designed around.
const FACES = {
  cormorant: { name: "Cormorant Garamond", stack: 'var(--font-display-face), "Cormorant Garamond", Georgia, serif', x: 0.39 },
  montserrat: { name: "Montserrat", stack: 'var(--font-heading), "Montserrat", Arial, sans-serif', x: 0.53 },
  montserratText: { name: "Montserrat", stack: 'var(--ff-montserrat), "Montserrat", Arial, sans-serif', x: 0.53 },
  poppins: { name: "Poppins", stack: 'var(--font-body), "Poppins", Arial, sans-serif', x: 0.55 },
  playfair: { name: "Playfair Display", stack: 'var(--ff-playfair), "Playfair Display", Georgia, serif', x: 0.52 },
  inter: { name: "Inter", stack: 'var(--ff-inter), "Inter", Arial, sans-serif', x: 0.55 },
  manrope: { name: "Manrope", stack: 'var(--ff-manrope), "Manrope", Arial, sans-serif', x: 0.54 },
  dmSans: { name: "DM Sans", stack: 'var(--ff-dm-sans), "DM Sans", Arial, sans-serif', x: 0.51 },
  sourceSans: { name: "Source Sans 3", stack: 'var(--ff-source-sans), "Source Sans 3", Arial, sans-serif', x: 0.49 },
  outfit: { name: "Outfit", stack: 'var(--ff-outfit), "Outfit", Arial, sans-serif', x: 0.48 },
  lato: { name: "Lato", stack: 'var(--ff-lato), "Lato", Arial, sans-serif', x: 0.51 },
};

// Per heading level: weight, letter-spacing, line-height.
const levels = (h1, h2, h3) => ({ h1, h2, h3 });
const lvl = (weight, tracking, leading) => ({ weight, tracking, leading });

export const PRESETS = [
  {
    id: "original",
    name: "Original Ginkgo",
    description: "La tipografía con la que se lanzó el sitio: Cormorant Garamond, Montserrat y Poppins.",
    faces: { display: "cormorant", ui: "montserrat", body: "poppins" },
    original: true,
  },
  {
    id: "elegancia-clasica",
    name: "Elegancia Clásica",
    description: "Sofisticada y elegante, de bienes raíces de lujo. Títulos con serifa refinada; texto limpio y muy legible.",
    faces: { display: "playfair", ui: "inter", body: "inter" },
    scale: { display: 0.88, ui: 1, body: 1 },
    headings: levels(lvl(500, "-0.02em", 1.08), lvl(500, "-0.015em", 1.1), lvl(500, "-0.01em", 1.18)),
    displayItalic: "italic",
  },
  {
    id: "moderno-minimalista",
    name: "Moderno Minimalista",
    description: "Minimalista, contemporánea y arquitectónica. Títulos limpios y modernos; texto equilibrado y profesional.",
    faces: { display: "manrope", ui: "manrope", body: "inter" },
    scale: { display: 0.87, ui: 1, body: 1 },
    headings: levels(lvl(500, "-0.035em", 1.06), lvl(500, "-0.03em", 1.1), lvl(600, "-0.02em", 1.2)),
    displayItalic: "normal", // Manrope has no italic; a faked slant looks broken
  },
  {
    id: "editorial-premium",
    name: "Editorial Premium",
    description: "Editorial arquitectónica de alto nivel. Serifa elegante y expresiva con un texto sans-serif contemporáneo.",
    faces: { display: "cormorant", ui: "montserrat", body: "montserratText" },
    scale: { display: 1, ui: 1, body: 1 },
    headings: levels(lvl(500, "-0.02em", 1.04), lvl(500, "-0.01em", 1.06), lvl(500, "-0.01em", 1.12)),
    displayItalic: "italic",
  },
  {
    id: "corporativo-profesional",
    name: "Corporativo Profesional",
    description: "Profesional, confiable y corporativa. Títulos estructurados y firmes; texto claro y accesible.",
    faces: { display: "dmSans", ui: "dmSans", body: "sourceSans" },
    scale: { display: 0.87, ui: 1, body: 1.08 },
    headings: levels(lvl(600, "-0.03em", 1.08), lvl(600, "-0.025em", 1.12), lvl(600, "-0.015em", 1.2)),
    displayItalic: "normal",
  },
  {
    id: "contemporaneo-creativo",
    name: "Contemporáneo Creativo",
    description: "Contemporánea, audaz y distintiva. Títulos modernos y expresivos; texto amable y legible.",
    faces: { display: "outfit", ui: "outfit", body: "lato" },
    scale: { display: 0.9, ui: 1, body: 1.05 },
    headings: levels(lvl(600, "-0.025em", 1.05), lvl(600, "-0.02em", 1.1), lvl(500, "-0.01em", 1.18)),
    displayItalic: "normal", // Outfit has no italic
  },
];

export const PRESET_BY_ID = Object.fromEntries(PRESETS.map((p) => [p.id, p]));
export const isPresetId = (id) => typeof id === "string" && Object.hasOwn(PRESET_BY_ID, id);

export function presetFaces(presetId) {
  const preset = PRESET_BY_ID[presetId] || PRESET_BY_ID[DEFAULT_PRESET];
  return {
    display: FACES[preset.faces.display].name,
    ui: FACES[preset.faces.ui].name,
    body: FACES[preset.faces.body].name,
  };
}

const adjust = (face, scale) => +(FACES[face].x * scale).toFixed(3);

// Props for the element that wraps the public site (and the CRM preview).
// The original typography returns nothing at all, so with the default active
// the site's markup and CSS are exactly what they were before this feature.
export function typographyScopeProps(presetId) {
  const preset = PRESET_BY_ID[presetId];
  if (!preset || preset.original) return {};
  const { faces, scale, headings } = preset;
  const style = {
    "--font-display": FACES[faces.display].stack,
    "--font-serif": FACES[faces.ui].stack,
    "--font-sans": FACES[faces.body].stack,
    "--type-display-adjust": adjust(faces.display, scale.display),
    "--type-ui-adjust": adjust(faces.ui, scale.ui),
    "--type-body-adjust": adjust(faces.body, scale.body),
    "--type-display-italic": preset.displayItalic,
  };
  for (const level of ["h1", "h2", "h3"]) {
    style[`--type-${level}-weight`] = headings[level].weight;
    style[`--type-${level}-tracking`] = headings[level].tracking;
    style[`--type-${level}-leading`] = headings[level].leading;
  }
  return { "data-typography": preset.id, style };
}

// --- Seasonal schedule ---------------------------------------------------

export const SEASONS = [
  { key: "primavera", label: "Primavera", defaultStart: "03-20" },
  { key: "verano", label: "Verano", defaultStart: "06-21" },
  { key: "otono", label: "Otoño", defaultStart: "09-22" },
  { key: "invierno", label: "Invierno", defaultStart: "12-21" },
];

export const DEFAULT_SCHEDULE = {
  enabled: false,
  seasons: SEASONS.map((s) => ({ key: s.key, start: s.defaultStart, preset: "" })), // "" = estilo predeterminado
};

const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export function isValidMonthDay(value) {
  const m = /^(\d{2})-(\d{2})$/.exec(value || "");
  if (!m) return false;
  const month = Number(m[1]);
  const day = Number(m[2]);
  return month >= 1 && month <= 12 && day >= 1 && day <= DAYS_IN_MONTH[month - 1];
}

// "MM-DD" of a moment, in Mexico's time zone (the business's).
export function monthDayInMexico(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TYPOGRAPHY_TIMEZONE,
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get("month")}-${get("day")}`;
}

// The season a date falls in: the one whose start date is the latest on or
// before it, wrapping around the new year (early January is still winter).
export function seasonOn(schedule, date) {
  const seasons = [...(schedule?.seasons || [])].sort((a, b) => a.start.localeCompare(b.start));
  if (seasons.length === 0) return null;
  const today = monthDayInMexico(date);
  return [...seasons].reverse().find((s) => s.start <= today) || seasons[seasons.length - 1];
}

// The next moment a season starts after `date` (midnight in Mexico, near enough
// for an hourly-refreshed site), with that season.
export function nextSeasonChange(schedule, date) {
  const seasons = [...(schedule?.seasons || [])].sort((a, b) => a.start.localeCompare(b.start));
  if (seasons.length === 0) return null;
  const today = monthDayInMexico(date);
  const year = Number(new Intl.DateTimeFormat("en-CA", { timeZone: TYPOGRAPHY_TIMEZONE, year: "numeric" }).format(date));
  const upcoming = seasons.find((s) => s.start > today);
  const season = upcoming || seasons[0];
  const y = upcoming ? year : year + 1;
  // 06:00 UTC = midnight in Mexico City (UTC-6, no daylight saving since 2022).
  return { season, at: new Date(`${y}-${season.start}T06:00:00Z`) };
}

// Normalises whatever is stored on siteSettings.typography.
export function readTypographyConfig(raw) {
  const preset = isPresetId(raw?.preset) ? raw.preset : DEFAULT_PRESET;
  const storedSeasons = Array.isArray(raw?.schedule?.seasons) ? raw.schedule.seasons : [];
  const seasons = SEASONS.map((s) => {
    const saved = storedSeasons.find((x) => x?.key === s.key) || {};
    return {
      key: s.key,
      start: isValidMonthDay(saved.start) ? saved.start : s.defaultStart,
      preset: isPresetId(saved.preset) ? saved.preset : "",
    };
  });
  return {
    preset,
    previousPreset: isPresetId(raw?.previousPreset) ? raw.previousPreset : null,
    appliedAt: raw?.appliedAt || null,
    appliedBy: raw?.appliedBy || null,
    manualUntil: raw?.manualUntil || null,
    schedule: { enabled: raw?.schedule?.enabled === true, seasons },
  };
}

// What the site shows right now. Without a schedule (or while a manual choice
// is overriding it) that's the applied preset; otherwise the current season's
// preset, or the applied one when the season is set to "Estilo predeterminado".
export function resolveActivePreset(config, date = new Date()) {
  const { preset, schedule, manualUntil } = config;
  if (!schedule.enabled) return { preset, source: "manual" };
  if (manualUntil && date < new Date(manualUntil)) return { preset, source: "override" };
  const season = seasonOn(schedule, date);
  if (season?.preset) return { preset: season.preset, source: "season", season: season.key };
  return { preset, source: "season-default", season: season?.key };
}
