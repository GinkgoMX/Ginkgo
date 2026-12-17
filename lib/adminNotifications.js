import "server-only";
import { createHash } from "node:crypto";
import { sanityWriteClient } from "./sanity/writeClient";
import { isValidCoordinates } from "./maps";

// The CRM's bell (components/admin/NotificationBell.jsx). Everything is
// computed from data the CRM already has — leads, the activity log and the
// properties/regions themselves — so nothing has to remember to "send" a
// notification. The only thing stored is, per person, when they last opened
// the bell (an `adminUserState` document), which decides what counts as unread.

const HOUR = 60 * 60 * 1000;
const WAITING_AFTER_MS = 48 * HOUR; // a lead still "Nuevo" after this is waiting
const NEW_LEADS_WINDOW_MS = 14 * 24 * HOUR;
const TEAM_WINDOW_MS = 7 * 24 * HOUR;
const FIRST_VISIT_LOOKBACK_MS = 7 * 24 * HOUR;

const FORM_LABELS = {
  property_info: "Solicitud de información",
  sell_property: "Promover propiedad",
  search_property: "Búsqueda a la medida",
  general: "Contacto general",
};

const ACTION_VERBS = {
  create: "creó",
  update: "actualizó",
  delete: "eliminó",
  publish: "publicó",
  unpublish: "ocultó",
};

const ENTITY_LINKS = {
  opportunity: (id) => `/admin/propiedades/${id}`,
  region: (id) => `/admin/regiones/${id}`,
  insight: (id) => `/admin/insights/${id}`,
  siteDocument: () => "/admin/documentos",
  siteContent: () => "/admin/contenido",
  siteSettings: () => "/admin/configuracion",
  lead: (id) => `/admin/leads#lead-${id}`,
};

function userStateId(email) {
  return `adminUserState-${createHash("sha256").update(email.toLowerCase()).digest("hex").slice(0, 32)}`;
}

function fullName(lead) {
  return [lead.name, lead.lastName].filter(Boolean).join(" ") || lead.email || "Sin nombre";
}

function leadContext(lead) {
  const form = FORM_LABELS[lead.formType] || "Formulario";
  const property = lead.property?.name?.es || lead.propertyName;
  return property ? `${form} · ${property}` : form;
}

// wa.me needs the full international number, digits only. Mexican numbers are
// often typed without the 52 prefix.
function whatsappHref(phone) {
  let digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 10) digits = `52${digits}`;
  return digits.length >= 11 ? `https://wa.me/${digits}` : null;
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export async function getNotifications(session) {
  const email = session?.user?.email || "";
  const now = Date.now();
  const since = (ms) => new Date(now - ms).toISOString();

  const data = await sanityWriteClient.fetch(
    `{
      "state": *[_id == $stateId][0]{ seenAt },
      "newLeads": *[_type == "lead" && createdAt > $newSince] | order(createdAt desc)[0...15]{
        _id, name, lastName, email, phone, formType, status, createdAt, propertyName, "property": property->{ name }
      },
      "waitingLeads": *[_type == "lead" && (status == "nuevo" || !defined(status)) && createdAt < $waitingBefore]
        | order(createdAt asc)[0...15]{
        _id, name, lastName, email, phone, formType, createdAt, propertyName, "property": property->{ name }
      },
      "team": *[_type == "activityLog" && createdAt > $teamSince && lower(actorEmail) != lower($email)]
        | order(createdAt desc)[0...10]{ _id, actorName, action, entityType, entityId, entityLabel, createdAt },
      "publicProperties": *[_type == "opportunity" && status == "disponible"]{
        _id, "name": name.es, "nameEn": name.en, "briefEs": briefDescription.es, "briefEn": briefDescription.en,
        coordinates, "hasPhoto": defined(image.asset) || count(gallery[defined(asset)]) > 0
      },
      "visibleRegions": *[_type == "region" && !(hidden == true)]{ _id, "name": name.es, "hasHero": defined(heroImage.asset) }
    }`,
    {
      stateId: email ? userStateId(email) : "none",
      email,
      newSince: since(NEW_LEADS_WINDOW_MS),
      waitingBefore: since(WAITING_AFTER_MS),
      teamSince: since(TEAM_WINDOW_MS),
    }
  );

  const seenAt = data.state?.seenAt || since(FIRST_VISIT_LOOKBACK_MS);
  const items = [];

  for (const lead of data.newLeads) {
    if ((lead.status || "nuevo") !== "nuevo" && lead.createdAt <= seenAt) continue; // already handled
    items.push({
      id: `lead-new-${lead._id}`,
      kind: "lead_new",
      group: "leads",
      title: "Nuevo lead",
      text: `${fullName(lead)} — ${leadContext(lead)}`,
      at: lead.createdAt,
      href: `/admin/leads#lead-${lead._id}`,
      unread: lead.createdAt > seenAt,
    });
  }

  for (const lead of data.waitingLeads) {
    const overdueAt = new Date(new Date(lead.createdAt).getTime() + WAITING_AFTER_MS).toISOString();
    const days = Math.max(2, Math.floor((now - new Date(lead.createdAt).getTime()) / (24 * HOUR)));
    items.push({
      id: `lead-waiting-${lead._id}`,
      kind: "lead_waiting",
      group: "leads",
      title: `Lead sin atender · ${days} días`,
      text: `${fullName(lead)} — ${leadContext(lead)} · sigue en «Nuevo»`,
      at: overdueAt,
      href: `/admin/leads#lead-${lead._id}`,
      whatsapp: whatsappHref(lead.phone),
      unread: overdueAt > seenAt,
    });
  }

  for (const entry of data.team) {
    const link = ENTITY_LINKS[entry.entityType];
    items.push({
      id: `team-${entry._id}`,
      kind: "team",
      group: "team",
      actor: entry.actorName || "Alguien",
      title: `${entry.actorName || "Alguien"} ${ACTION_VERBS[entry.action] || "modificó"}`,
      text: entry.entityLabel ? `«${entry.entityLabel}»` : "",
      at: entry.createdAt,
      href: entry.action === "delete" || !link ? null : link(entry.entityId),
      unread: entry.createdAt > seenAt,
    });
  }

  // Site to-dos: a standing checklist, not events, so they never count as unread.
  const todos = [];
  for (const p of data.publicProperties) {
    if (p.coordinates && !isValidCoordinates(p.coordinates)) {
      todos.push({
        id: `todo-coords-${p._id}`,
        kind: "todo_map",
        title: `«${p.name}» no aparece en el mapa`,
        text: "Sus coordenadas no son válidas · Corregir ubicación",
        href: `/admin/propiedades/${p._id}`,
      });
    }
  }
  const noPhoto = data.publicProperties.filter((p) => !p.hasPhoto);
  if (noPhoto.length) {
    todos.push({
      id: "todo-property-photos",
      kind: "todo_photo",
      title: `${plural(noPhoto.length, "propiedad publicada", "propiedades publicadas")} sin foto`,
      text: "En el sitio se ven con el fondo azul · Agregar fotos",
      href: noPhoto.length === 1 ? `/admin/propiedades/${noPhoto[0]._id}` : "/admin/propiedades",
    });
  }
  const noHero = data.visibleRegions.filter((r) => !r.hasHero);
  if (noHero.length) {
    todos.push({
      id: "todo-region-photos",
      kind: "todo_photo",
      title: `${plural(noHero.length, "región", "regiones")} sin foto de portada`,
      text: "En Inicio se ven con el fondo azul · Ver regiones",
      href: noHero.length === 1 ? `/admin/regiones/${noHero[0]._id}` : "/admin/regiones",
    });
  }
  const missingEn = data.publicProperties.filter((p) => !p.nameEn?.trim() || (p.briefEs?.trim() && !p.briefEn?.trim()));
  if (missingEn.length) {
    todos.push({
      id: "todo-english",
      kind: "todo_language",
      title: `${plural(missingEn.length, "propiedad publicada", "propiedades publicadas")} sin texto en inglés`,
      text: "La versión EN muestra campos vacíos · Revisar",
      href: missingEn.length === 1 ? `/admin/propiedades/${missingEn[0]._id}` : "/admin/propiedades",
    });
  }

  items.sort((a, b) => (b.unread - a.unread) || b.at.localeCompare(a.at));
  return { items, todos, unread: items.filter((i) => i.unread).length, seenAt };
}

// "Marcar todo como leído" / opening the bell.
export async function markNotificationsSeen(session) {
  const email = session?.user?.email;
  if (!email) return;
  const id = userStateId(email);
  await sanityWriteClient
    .transaction()
    .createIfNotExists({ _id: id, _type: "adminUserState", email: email.toLowerCase() })
    .patch(id, (p) => p.set({ seenAt: new Date().toISOString() }))
    .commit();
}
