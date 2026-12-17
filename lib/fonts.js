import {
  Cormorant_Garamond,
  DM_Sans,
  Inter,
  Lato,
  Manrope,
  Montserrat,
  Outfit,
  Playfair_Display,
  Poppins,
  Source_Sans_3,
} from "next/font/google";

// Every typeface the site can use, self-hosted by next/font (no request to
// Google at runtime). Each one only defines a CSS variable on <html>; the
// browser downloads a font file only when some visible text actually uses
// that family, so the typography presets that aren't active cost nothing.
//
// The three ORIGINAL faces keep their original setup, preload included, so
// the default ("Original Ginkgo") renders exactly as before. The preset-only
// faces are not preloaded: preloading would download them on every visit.

// Original UI/label face (and the CRM's face) — unchanged.
export const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-heading",
  weight: ["500", "600", "700"],
});

// Original body face.
export const poppins = Poppins({
  subsets: ["latin"],
  variable: "--font-body",
  weight: ["400", "500", "600"],
});

// Original display face for large public headlines (also Editorial Premium's).
export const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--font-display-face",
  weight: ["500", "600"],
  style: ["normal", "italic"],
});

// next/font only accepts literal options (no spreads or shared objects).
export const playfair = Playfair_Display({ subsets: ["latin"], display: "swap", preload: false, variable: "--ff-playfair", style: ["normal", "italic"] });
export const inter = Inter({ subsets: ["latin"], display: "swap", preload: false, variable: "--ff-inter" });
export const manrope = Manrope({ subsets: ["latin"], display: "swap", preload: false, variable: "--ff-manrope" });
export const dmSans = DM_Sans({ subsets: ["latin"], display: "swap", preload: false, variable: "--ff-dm-sans", style: ["normal", "italic"] });
export const sourceSans = Source_Sans_3({ subsets: ["latin"], display: "swap", preload: false, variable: "--ff-source-sans" });
export const outfit = Outfit({ subsets: ["latin"], display: "swap", preload: false, variable: "--ff-outfit" });
// Lato has no variable version: the site uses 400–700, plus 300 for light text.
// Montserrat as body text (Editorial Premium) needs 400, which the original
// UI face above deliberately doesn't load; a separate load keeps that one
// byte-for-byte as it was.
export const montserratText = Montserrat({ subsets: ["latin"], display: "swap", preload: false, variable: "--ff-montserrat", weight: ["400", "500", "600"] });
export const lato = Lato({ subsets: ["latin"], display: "swap", preload: false, variable: "--ff-lato", weight: ["300", "400", "700"] });

export const fontVariableClasses = [
  montserrat,
  poppins,
  cormorant,
  montserratText,
  playfair,
  inter,
  manrope,
  dmSans,
  sourceSans,
  outfit,
  lato,
]
  .map((f) => f.variable)
  .join(" ");
