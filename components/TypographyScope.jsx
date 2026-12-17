import { getActiveTypographyScope } from "@/lib/siteSettings";

// Wraps the public site in the active typography preset (lib/typography.js).
// display: contents — the wrapper creates no box, so it can't affect layout;
// it only carries the CSS variables the text inherits. With the original
// typography it renders nothing extra at all.
export default async function TypographyScope({ children }) {
  const scope = await getActiveTypographyScope();
  if (!scope["data-typography"]) return children;
  return (
    <div className="contents" {...scope}>
      {children}
    </div>
  );
}
