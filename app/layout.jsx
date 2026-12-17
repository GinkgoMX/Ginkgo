import "./globals.css";
import Analytics from "@/components/Analytics";
import RevealObserver from "@/components/RevealObserver";
// All typefaces live in lib/fonts.js: the three original faces (Montserrat
// UI, Poppins body, Cormorant display) plus those of the typography presets
// (lib/typography.js), which are only downloaded when a preset uses them.
import { fontVariableClasses } from "@/lib/fonts";

export const metadata = {
  metadataBase: new URL("https://ginkgomx.com"),
  title: {
    default: "GINKGO — Strategic Land Opportunities in Mexico",
    template: "%s | GINKGO",
  },
};

export default function RootLayout({ children }) {
  return (
    // suppressHydrationWarning: the inline script below adds the "js" class
    // before React hydrates, which would otherwise be reported as a mismatch.
    <html className={fontVariableClasses} suppressHydrationWarning>
      <body>
        {/* Scroll-reveal styles only apply under html.js, so if scripts never
            run nothing is left hidden. */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
        {children}
        <RevealObserver />
        <Analytics />
      </body>
    </html>
  );
}
