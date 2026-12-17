import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/requireApiRole";
import { ROLES } from "@/lib/auth/roles";
import { sanityWriteClient } from "@/lib/sanity/writeClient";

const STATUS_LABELS = {
  disponible: "Publicada",
  oculto: "Oculta en el sitio",
  reservado: "Reservada",
  vendido: "Vendida",
};
const LEAD_STATUS = {
  nuevo: "Nuevo",
  contactado: "Contactado",
  seguimiento: "En seguimiento",
  cerrado: "Cerrado",
  descartado: "Descartado",
};

const join = (...parts) => parts.filter(Boolean).join(" · ");

// Everything the global search (components/admin/GlobalSearch.jsx) can find,
// as one compact list. The CRM holds a few dozen records, so the browser
// loads this once when the search opens and filters as you type — instant,
// accent-insensitive, and no query per keystroke.
// Each entry: { type, id, title, subtitle, href, terms } — `terms` is extra
// text that matches but isn't shown (emails, phones, slugs).
export async function GET() {
  const auth = await requireApiRole([ROLES.ADMIN, ROLES.ASSISTANT, ROLES.VIEWER]);
  if (auth.error) return auth.error;

  let data;
  try {
    data = await sanityWriteClient.fetch(`{
      "properties": *[_type == "opportunity"] | order(order asc){
        _id, name, status, featured, surface, "slug": slug.current, city, "region": region->name.es
      },
      "regions": *[_type == "region"] | order(order asc){ _id, name, hidden, "slug": slug.current },
      "leads": *[_type == "lead"] | order(createdAt desc)[0...300]{
        _id, name, lastName, email, phone, company, status, createdAt, propertyName, "property": property->name.es
      },
      "documents": *[_type == "siteDocument"] | order(uploadedAt desc)[0...300]{
        _id, title, "property": property->name.es, "region": region->name.es, "filename": file.asset->originalFilename
      },
      "insights": *[_type == "insight"] | order(date desc){ _id, title, category, "slug": slug.current }
    }`);
  } catch (error) {
    console.error("Search index failed:", error);
    return NextResponse.json({ error: "No se pudo cargar la búsqueda." }, { status: 502 });
  }

  const entries = [
    ...data.properties.map((p) => ({
      type: "property",
      id: p._id,
      title: p.name?.es || p.name?.en || "Sin nombre",
      subtitle: join(p.city?.es || p.region, p.surface, STATUS_LABELS[p.status] || p.status, p.featured && "Destacada"),
      href: `/admin/propiedades/${p._id}`,
      terms: join(p.name?.en, p.slug, p.region, p._id.replace(/^opportunity-/, "")),
    })),
    ...data.regions.map((r) => ({
      type: "region",
      id: r._id,
      title: r.name?.es || "Sin nombre",
      subtitle: r.hidden ? "Región · oculta en el sitio" : "Región · visible en el sitio",
      href: `/admin/regiones/${r._id}`,
      terms: join(r.name?.en, r.slug),
    })),
    ...data.leads.map((l) => ({
      type: "lead",
      id: l._id,
      title: [l.name, l.lastName].filter(Boolean).join(" ") || l.email || "Sin nombre",
      subtitle: join(l.property || l.propertyName, LEAD_STATUS[l.status || "nuevo"], l.createdAt && new Date(l.createdAt).toLocaleDateString("es-MX")),
      href: `/admin/leads#lead-${l._id}`,
      terms: join(l.email, l.phone, l.phone?.replace(/\D/g, ""), l.company),
    })),
    ...data.documents.map((d) => ({
      type: "document",
      id: d._id,
      title: d.title || d.filename || "Documento",
      subtitle: join(d.property || d.region, d.filename),
      href: "/admin/documentos",
      terms: d.filename || "",
    })),
    ...data.insights.map((i) => ({
      type: "insight",
      id: i._id,
      title: i.title?.es || i.title?.en || "Sin título",
      subtitle: join("Artículo", i.category?.es),
      href: `/admin/insights/${i._id}`,
      terms: join(i.title?.en, i.slug),
    })),
  ];

  return NextResponse.json({ entries }, { headers: { "Cache-Control": "no-store" } });
}
