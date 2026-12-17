"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Card from "@/components/ui/Card";
import Button, { buttonClasses } from "@/components/ui/Button";
import Eyebrow from "@/components/ui/Eyebrow";
import { readJsonResponse } from "@/lib/client/imageUpload";
import {
  PRESETS,
  PRESET_BY_ID,
  SEASONS,
  TYPOGRAPHY_TIMEZONE,
  nextSeasonChange,
  presetFaces,
  resolveActivePreset,
  seasonOn,
  typographyScopeProps,
} from "@/lib/typography";

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const SEASON_LABEL = Object.fromEntries(SEASONS.map((s) => [s.key, s.label]));

const formatDate = (iso, withTime = false) =>
  new Date(iso).toLocaleString("es-MX", {
    timeZone: TYPOGRAPHY_TIMEZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });

const monthDayLabel = (md) => {
  const [m, d] = md.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}`;
};

// The sample content of the preview, in both of the site's languages.
const SAMPLE = {
  es: {
    nav: ["Oportunidades", "Mapa", "Servicios", "Nosotros", "Contacto"],
    eyebrow: "Análisis · Estructura · Comercialización",
    h1: "Oportunidades de Desarrollo Inmobiliario en México",
    lead: "Identificamos, estructuramos y comercializamos oportunidades inmobiliarias.",
    primary: "Explorar oportunidades",
    secondary: "Solicitar información",
    tagline: "No solo es tierra. Es el inicio de grandes proyectos.",
    sectionEyebrow: "Nuestro enfoque",
    h2: "¿Por qué Ginkgo?",
    body: "Evaluamos el potencial urbano, la conectividad, la vocación y las posibilidades de desarrollo para identificar oportunidades con verdadero valor.",
    card: "Cadereyta de Montes",
    cardText: "Macrolote urbano de 5.65 hectáreas con alto potencial de desarrollo.",
    surface: "Superficie",
    cta: "Conocer la oportunidad",
  },
  en: {
    nav: ["Opportunities", "Map", "Services", "About", "Contact"],
    eyebrow: "Analysis · Structure · Commercialization",
    h1: "Real Estate Development Opportunities in Mexico",
    lead: "We identify, structure, and market real estate opportunities.",
    primary: "Explore opportunities",
    secondary: "Request information",
    tagline: "It's not just land. It's the beginning of great projects.",
    sectionEyebrow: "Our approach",
    h2: "Why Ginkgo?",
    body: "We evaluate urban potential, connectivity, land vocation, and development possibilities to identify opportunities with real value.",
    card: "Cadereyta de Montes",
    cardText: "A 5.65-hectare urban land tract with high development potential.",
    surface: "Surface",
    cta: "View opportunity",
  },
};

// A slice of the public site, built with the site's own components and
// classes, inside the same wrapper the public layouts use — so what you see
// here is how the site will render. Nothing here touches the live site.
function SitePreview({ presetId, lang }) {
  const t = SAMPLE[lang];
  const scope = typographyScopeProps(presetId);
  return (
    <div {...scope} className="overflow-hidden rounded-lg border border-border">
      <div className="flex items-center justify-between gap-6 bg-charcoal px-6 py-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/ginkgo-logo.png" alt="Ginkgo" className="h-10 w-[60px] object-contain" />
        <div className="flex flex-wrap justify-end gap-x-6 gap-y-1 font-serif text-[12px] font-medium tracking-[0.06em] text-white/90">
          {t.nav.map((item) => (
            <span key={item}>{item}</span>
          ))}
        </div>
      </div>

      <div className="bg-brand-700 px-8 py-14 text-center text-white">
        <Eyebrow className="justify-center text-white/80">{t.eyebrow}</Eyebrow>
        <h1 className="mx-auto mt-6 max-w-2xl font-display text-5xl font-medium leading-[1.02] tracking-[-0.02em]">{t.h1}</h1>
        <p className="mx-auto mt-6 max-w-xl text-lg leading-[1.8] text-white/80">{t.lead}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-4">
          {/* The site's own button styles, as inert samples. */}
          <span className={buttonClasses()}>{t.primary}</span>
          <span className={buttonClasses({ variant: "ghost" })}>{t.secondary}</span>
        </div>
      </div>

      <div className="bg-charcoal px-8 py-10 text-center">
        <p className="mx-auto max-w-2xl font-display text-3xl font-medium italic leading-[1.2] tracking-[-0.005em] text-white">{t.tagline}</p>
      </div>

      <div className="grid grid-cols-1 gap-8 bg-cream px-8 py-12 lg:grid-cols-[1fr_17rem]">
        <div>
          <Eyebrow>{t.sectionEyebrow}</Eyebrow>
          <h2 className="mt-5 font-display text-4xl font-medium leading-[1.06] tracking-[-0.01em] text-charcoal md:text-5xl">{t.h2}</h2>
          <p className="mt-6 max-w-xl text-base leading-[1.8] text-ink">{t.body}</p>
        </div>
        <div className="rounded-xl bg-paper p-6 ring-1 ring-border">
          <h3 className="font-display text-[1.7rem] font-medium leading-[1.12] tracking-[-0.01em] text-charcoal">{t.card}</h3>
          <p className="mt-3 text-sm leading-[1.75] text-ink">{t.cardText}</p>
          <p className="mt-5 font-serif text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">{t.surface}</p>
          <p className="mt-1 font-display text-xl font-medium text-charcoal">5.65 ha</p>
          <p className="mt-5 font-serif text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-600">{t.cta} →</p>
        </div>
      </div>
    </div>
  );
}

function PresetCard({ preset, selected, live, onSelect }) {
  const faces = presetFaces(preset.id);
  const scope = typographyScopeProps(preset.id);
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex h-full flex-col rounded-lg border bg-paper p-4 text-left transition-colors ${
        selected ? "border-brand-600 ring-2 ring-brand-600/20" : "border-border hover:border-brand-600"
      }`}
    >
      <span className="flex items-start justify-between gap-2">
        <span className="text-sm font-semibold text-charcoal">{preset.name}</span>
        {live && <span className="shrink-0 rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-semibold text-white">En el sitio</span>}
      </span>
      {/* Sample in the preset's own faces. */}
      <span {...scope} className="mt-3 block">
        <span className="block font-display text-[1.6rem] font-medium leading-[1.1] text-charcoal">Aa Ginkgo</span>
        <span className="mt-1 block text-xs leading-relaxed text-ink">Tierra con potencial de desarrollo.</span>
      </span>
      <span className="mt-3 block text-[11px] leading-relaxed text-muted">
        Títulos: {faces.display}
        <br />
        Texto: {faces.body}
        {faces.ui !== faces.body && faces.ui !== faces.display && (
          <>
            <br />
            Menús y botones: {faces.ui}
          </>
        )}
      </span>
    </button>
  );
}

export default function TypographyManager({ initialConfig }) {
  const router = useRouter();
  const [config, setConfig] = useState(initialConfig);
  const [now, setNow] = useState(() => new Date());
  const live = useMemo(() => resolveActivePreset(config, now), [config, now]);
  const [selected, setSelected] = useState(live.preset);
  const [previewOf, setPreviewOf] = useState("selected"); // "selected" | "live"
  const [lang, setLang] = useState("es");
  const [busy, setBusy] = useState("");
  const [toast, setToast] = useState(null);
  const [error, setError] = useState("");
  const [schedule, setSchedule] = useState(initialConfig.schedule);
  const scheduleDirty = JSON.stringify(schedule) !== JSON.stringify(config.schedule);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  async function send(action, payload, successMessage) {
    setBusy(action);
    setError("");
    try {
      const res = await fetch("/api/admin/apariencia/tipografia", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...payload }),
      });
      const data = await readJsonResponse(res, "No se pudo guardar la tipografía.");
      setConfig(data.config);
      setSchedule(data.config.schedule);
      setNow(new Date());
      if (action !== "schedule") setSelected(data.active.preset);
      setToast(successMessage(data));
      router.refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }

  const liveName = PRESET_BY_ID[live.preset].name;
  const previewPreset = previewOf === "live" ? live.preset : selected;
  const overrideActive = live.source === "override";
  const nextChange = config.schedule.enabled ? nextSeasonChange(config.schedule, now) : null;

  // The next four season changes with what each one will show.
  const calendarPreview = useMemo(() => {
    const rows = [];
    let cursor = now;
    for (let i = 0; i < SEASONS.length; i += 1) {
      const change = nextSeasonChange(schedule, cursor);
      if (!change) break;
      rows.push({ ...change, preset: change.season.preset || config.preset });
      cursor = new Date(change.at.getTime() + 60_000);
    }
    return rows;
  }, [schedule, config.preset, now]);
  const seasonToday = seasonOn(schedule, now);

  function updateSeason(key, patch) {
    setSchedule((s) => ({ ...s, seasons: s.seasons.map((x) => (x.key === key ? { ...x, ...patch } : x)) }));
  }

  return (
    <div className="space-y-6">
      {/* Active style */}
      <Card>
        <h2 className="font-serif text-lg font-semibold text-charcoal">Tipografía del sitio</h2>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Estilo activo</p>
            <p className="mt-1 text-xl font-semibold text-charcoal">{liveName}</p>
            <p className="mt-1 text-sm text-muted">
              {live.source === "season" && `Por el calendario: ${SEASON_LABEL[live.season]}. `}
              {live.source === "override" && `Cambio manual; el calendario se reanuda el ${formatDate(config.manualUntil)}. `}
              {config.appliedAt
                ? `Último cambio: ${formatDate(config.appliedAt, true)}${config.appliedBy ? ` por ${config.appliedBy}` : ""}.`
                : "Sin cambios desde el lanzamiento del sitio."}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!!busy || config.preset === "original"}
              onClick={() =>
                send("restore", {}, () => "Se restauró la tipografía original del sitio.")
              }
            >
              {busy === "restore" ? "Restaurando…" : "Restaurar estilo original"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!!busy || !config.previousPreset || config.previousPreset === config.preset}
              title={config.previousPreset ? `Volver a «${PRESET_BY_ID[config.previousPreset].name}»` : "No hay un cambio anterior"}
              onClick={() =>
                send("revert", {}, (d) => `Cambio revertido: el sitio vuelve a «${PRESET_BY_ID[d.config.preset].name}».`)
              }
            >
              {busy === "revert" ? "Revirtiendo…" : "Revertir cambio"}
            </Button>
          </div>
        </div>
        {config.previousPreset && config.previousPreset !== config.preset && (
          <p className="mt-3 text-xs text-muted">«Revertir cambio» vuelve a «{PRESET_BY_ID[config.previousPreset].name}».</p>
        )}
      </Card>

      {/* Choose + preview */}
      <Card>
        <h2 className="font-serif text-lg font-semibold text-charcoal">Seleccionar estilo</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Elegir un estilo solo cambia la vista previa. El sitio no cambia hasta que pulses «Aplicar tipografía al sitio».
        </p>
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
          {PRESETS.map((preset) => (
            <PresetCard
              key={preset.id}
              preset={preset}
              selected={selected === preset.id}
              live={live.preset === preset.id}
              onSelect={() => {
                setSelected(preset.id);
                setPreviewOf("selected");
              }}
            />
          ))}
        </div>
        <p className="mt-4 text-sm text-ink">{PRESET_BY_ID[selected].description}</p>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <h3 className="font-serif text-base font-semibold text-charcoal">Vista previa</h3>
          <div className="flex flex-wrap gap-3 text-xs">
            <div role="group" aria-label="Qué mostrar" className="flex overflow-hidden rounded-md border border-border">
              {[
                ["selected", `Seleccionado: ${PRESET_BY_ID[selected].name}`],
                ["live", "Actual del sitio"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={previewOf === value}
                  onClick={() => setPreviewOf(value)}
                  className={`px-3 py-1.5 ${previewOf === value ? "bg-brand-600 text-white" : "bg-paper text-ink hover:bg-cream"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div role="group" aria-label="Idioma de la vista previa" className="flex overflow-hidden rounded-md border border-border">
              {[
                ["es", "Español"],
                ["en", "English"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={lang === value}
                  onClick={() => setLang(value)}
                  className={`px-3 py-1.5 ${lang === value ? "bg-brand-600 text-white" : "bg-paper text-ink hover:bg-cream"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-4">
          <SitePreview presetId={previewPreset} lang={lang} />
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Button
            type="button"
            disabled={!!busy || (selected === config.preset && !overrideActive && live.preset === selected)}
            onClick={() =>
              send("apply", { preset: selected }, (d) => `Listo: el sitio ya usa «${PRESET_BY_ID[d.config.preset].name}».`)
            }
          >
            {busy === "apply" ? "Aplicando…" : "Aplicar tipografía al sitio"}
          </Button>
          {selected === live.preset ? (
            <span className="text-sm text-muted">Este es el estilo que el sitio muestra ahora.</span>
          ) : (
            config.schedule.enabled && (
              <span className="text-sm text-muted">
                Con el calendario activo, este cambio manual se mantiene hasta el inicio de la siguiente temporada
                {nextChange ? ` (${formatDate(nextChange.at.toISOString())})` : ""}.
              </span>
            )
          )}
        </div>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      </Card>

      {/* Seasonal schedule */}
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-lg font-semibold text-charcoal">Calendario de temporadas (opcional)</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              Cambia la tipografía automáticamente en cada temporada. Solo afecta la tipografía: nunca colores, imágenes,
              diseño ni contenido. Fechas en hora de la Ciudad de México; el sitio se actualiza dentro de la primera hora del día.
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm font-medium text-charcoal">
            <input
              type="checkbox"
              checked={schedule.enabled}
              onChange={(e) => setSchedule((s) => ({ ...s, enabled: e.target.checked }))}
              className="h-4 w-4 accent-brand-600"
            />
            Activar calendario
          </label>
        </div>

        <div className={`mt-5 overflow-x-auto ${schedule.enabled ? "" : "opacity-60"}`}>
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-border text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="py-2 pr-4 font-semibold">Temporada</th>
                <th className="py-2 pr-4 font-semibold">Empieza el</th>
                <th className="py-2 font-semibold">Estilo</th>
              </tr>
            </thead>
            <tbody>
              {schedule.seasons.map((season) => {
                const [m, d] = season.start.split("-").map(Number);
                const label = SEASON_LABEL[season.key];
                return (
                  <tr key={season.key} className="border-b border-border last:border-0">
                    <td className="py-3 pr-4 font-medium text-charcoal">
                      {label}
                      {schedule.enabled && seasonToday?.key === season.key && (
                        <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-600">Hoy</span>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex gap-2">
                        <select
                          aria-label={`${label}: día de inicio`}
                          value={d}
                          onChange={(e) => updateSeason(season.key, { start: `${String(m).padStart(2, "0")}-${String(e.target.value).padStart(2, "0")}` })}
                          className="rounded-md border border-border bg-paper px-2 py-1.5"
                        >
                          {Array.from({ length: [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1] }, (_, i) => i + 1).map((day) => (
                            <option key={day} value={day}>
                              {day}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label={`${label}: mes de inicio`}
                          value={m}
                          onChange={(e) => {
                            const month = Number(e.target.value);
                            const maxDay = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
                            updateSeason(season.key, { start: `${String(month).padStart(2, "0")}-${String(Math.min(d, maxDay)).padStart(2, "0")}` });
                          }}
                          className="rounded-md border border-border bg-paper px-2 py-1.5"
                        >
                          {MONTHS.map((name, i) => (
                            <option key={name} value={i + 1}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>
                    <td className="py-3">
                      <select
                        aria-label={`${label}: estilo`}
                        value={season.preset}
                        onChange={(e) => updateSeason(season.key, { preset: e.target.value })}
                        className="w-full max-w-xs rounded-md border border-border bg-paper px-2 py-1.5"
                      >
                        <option value="">Estilo predeterminado ({PRESET_BY_ID[config.preset].name})</option>
                        {PRESETS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-6 rounded-md bg-cream p-4 text-sm">
          <p className="font-semibold text-charcoal">Vista previa del calendario</p>
          {schedule.enabled ? (
            <ul className="mt-2 space-y-1 text-ink">
              <li>
                Hoy ({SEASON_LABEL[seasonToday?.key]}):{" "}
                <b className="font-semibold">
                  {PRESET_BY_ID[seasonToday?.preset || config.preset].name}
                </b>
                {overrideActive && !scheduleDirty && ` — ahora se muestra «${liveName}» por un cambio manual`}
              </li>
              {calendarPreview.map((row) => (
                <li key={row.season.key}>
                  {formatDate(row.at.toISOString())} · {SEASON_LABEL[row.season.key]} →{" "}
                  <b className="font-semibold">{PRESET_BY_ID[row.preset].name}</b>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-muted">Calendario desactivado: el sitio usa siempre el estilo aplicado arriba.</p>
          )}
          <p className="mt-2 text-xs text-muted">
            «Estilo predeterminado» es el estilo aplicado manualmente en esta pantalla (hoy «{PRESET_BY_ID[config.preset].name}»).
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-4">
          <Button
            type="button"
            disabled={!!busy || !scheduleDirty}
            onClick={() =>
              send("schedule", { schedule }, (d) =>
                d.config.schedule.enabled ? "Calendario guardado y activado." : "Calendario guardado (desactivado)."
              )
            }
          >
            {busy === "schedule" ? "Guardando…" : "Guardar calendario"}
          </Button>
          {overrideActive && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!!busy}
              onClick={() => send("resume", {}, () => "El sitio vuelve a seguir el calendario.")}
            >
              Volver al calendario ahora
            </Button>
          )}
          {scheduleDirty && <span className="text-sm text-muted">Cambios sin guardar.</span>}
        </div>
      </Card>

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 max-w-sm rounded-lg bg-charcoal px-5 py-4 text-sm text-white shadow-[0_24px_48px_-16px_rgb(12_26_47/0.5)]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
