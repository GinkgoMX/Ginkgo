import { redirect } from "next/navigation";
import { auth0 } from "@/lib/auth0";
import { getRole, ROLES } from "@/lib/auth/roles";
import { sanityWriteClient } from "@/lib/sanity/writeClient";
import { SETTINGS_DOC_ID } from "@/lib/siteSettings";
import { readTypographyConfig } from "@/lib/typography";
import SettingsTabs from "@/components/admin/SettingsTabs";
import TypographyManager from "@/components/admin/TypographyManager";

export const metadata = { title: "Apariencia" };

export default async function AparienciaPage() {
  const session = await auth0.getSession();
  if (getRole(session) !== ROLES.ADMIN) {
    redirect("/admin");
  }

  // Read with the write client (no CDN, no cache): the screen must show what
  // is stored right now.
  const doc = await sanityWriteClient.fetch(`*[_id == $id][0]{ typography }`, { id: SETTINGS_DOC_ID });
  const config = readTypographyConfig(doc?.typography);

  return (
    <div>
      <h1 className="mb-2 font-serif text-2xl font-semibold text-charcoal">Configuración</h1>
      <p className="mb-6 max-w-2xl text-sm text-muted">
        Apariencia del sitio público. Aquí solo cambia la tipografía: colores, logotipo, imágenes y diseño se mantienen.
      </p>
      <SettingsTabs />
      <TypographyManager initialConfig={config} />
    </div>
  );
}
