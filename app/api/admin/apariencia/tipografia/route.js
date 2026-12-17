import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireApiRole } from "@/lib/auth/requireApiRole";
import { ROLES } from "@/lib/auth/roles";
import { logActivity } from "@/lib/activityLog";
import { sanityWriteClient } from "@/lib/sanity/writeClient";
import { CONTACT_DEFAULTS, SETTINGS_DOC_ID } from "@/lib/siteSettings";
import {
  DEFAULT_PRESET,
  PRESET_BY_ID,
  SEASONS,
  isPresetId,
  isValidMonthDay,
  nextSeasonChange,
  readTypographyConfig,
  resolveActivePreset,
} from "@/lib/typography";

const badRequest = (message) => NextResponse.json({ error: message }, { status: 400 });

// Changes the site's typography (Configuración → Apariencia). Admins only,
// like the rest of Configuración. Body: { action, ... }
//   apply     { preset }            publish a preset
//   restore                         publish the original typography
//   revert                          go back to the previously applied preset
//   schedule  { schedule }          save the seasonal schedule
//   resume                          drop a manual override, follow the schedule
// The configuration lives on the existing siteSettings document, in
// `typography`; only that field is ever written.
export async function PUT(request) {
  const auth = await requireApiRole([ROLES.ADMIN]);
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  if (!body || typeof body.action !== "string") return badRequest("Datos inválidos.");

  const doc = await sanityWriteClient.fetch(`*[_id == $id][0]{ _id, typography }`, { id: SETTINGS_DOC_ID });
  const current = readTypographyConfig(doc?.typography);
  const now = new Date();
  const next = { ...current };
  let label;

  const publish = (presetId) => {
    if (presetId !== current.preset) next.previousPreset = current.preset;
    next.preset = presetId;
    next.appliedAt = now.toISOString();
    next.appliedBy = auth.session.user?.name || auth.session.user?.email || "";
    // With the schedule on, a manual choice holds until the next season starts.
    next.manualUntil = current.schedule.enabled ? nextSeasonChange(current.schedule, now)?.at.toISOString() : null;
    label = `Tipografía: ${PRESET_BY_ID[presetId].name}`;
  };

  switch (body.action) {
    case "apply":
      if (!isPresetId(body.preset)) return badRequest("Estilo tipográfico desconocido.");
      publish(body.preset);
      break;
    case "restore":
      publish(DEFAULT_PRESET);
      break;
    case "revert":
      if (!current.previousPreset) return badRequest("No hay un cambio anterior que revertir.");
      publish(current.previousPreset);
      break;
    case "resume":
      next.manualUntil = null;
      label = "Tipografía: se reanuda el calendario";
      break;
    case "schedule": {
      const input = body.schedule;
      if (!input || typeof input.enabled !== "boolean" || !Array.isArray(input.seasons)) return badRequest("Datos inválidos.");
      const seasons = [];
      for (const season of SEASONS) {
        const entry = input.seasons.find((s) => s?.key === season.key);
        if (!entry) return badRequest(`Falta la temporada ${season.label}.`);
        if (!isValidMonthDay(entry.start)) return badRequest(`${season.label}: la fecha de inicio no es válida.`);
        if (entry.preset !== "" && !isPresetId(entry.preset)) return badRequest(`${season.label}: estilo desconocido.`);
        seasons.push({ _key: season.key, key: season.key, start: entry.start, preset: entry.preset });
      }
      if (new Set(seasons.map((s) => s.start)).size !== seasons.length) {
        return badRequest("Dos temporadas no pueden empezar el mismo día.");
      }
      next.schedule = { enabled: input.enabled, seasons };
      // Saving the schedule hands control back to it.
      next.manualUntil = null;
      label = input.enabled ? "Tipografía: calendario de temporadas activado" : "Tipografía: calendario desactivado";
      break;
    }
    default:
      return badRequest("Acción desconocida.");
  }

  const typography = {
    preset: next.preset,
    previousPreset: next.previousPreset || null,
    appliedAt: next.appliedAt || null,
    appliedBy: next.appliedBy || null,
    manualUntil: next.manualUntil || null,
    schedule: {
      enabled: next.schedule.enabled,
      seasons: next.schedule.seasons.map((s) => ({ _key: s.key, key: s.key, start: s.start, preset: s.preset })),
    },
  };

  // Creating the document here would make the site treat Instagram/LinkedIn
  // as deliberately blank, so a missing one starts from the same defaults the
  // site was already showing.
  await sanityWriteClient
    .transaction()
    .createIfNotExists({
      _id: SETTINGS_DOC_ID,
      _type: "siteSettings",
      whatsappNumber: CONTACT_DEFAULTS.whatsappNumber,
      phoneDisplay: CONTACT_DEFAULTS.whatsappDisplay,
      email: CONTACT_DEFAULTS.email,
      instagramUrl: CONTACT_DEFAULTS.instagramUrl,
      linkedinUrl: CONTACT_DEFAULTS.linkedinUrl,
      address: CONTACT_DEFAULTS.address,
    })
    .patch(SETTINGS_DOC_ID, (p) => p.set({ typography }))
    .commit();

  await logActivity(auth.session, "update", { type: "siteSettings", id: SETTINGS_DOC_ID, label });
  revalidatePath("/", "layout");

  const saved = readTypographyConfig(typography);
  return NextResponse.json({ config: saved, active: resolveActivePreset(saved, now) });
}
