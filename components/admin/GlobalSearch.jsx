"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { SearchIcon } from "@/components/ui/icons";

const GROUPS = [
  { type: "property", label: "Propiedades" },
  { type: "region", label: "Regiones" },
  { type: "lead", label: "Leads" },
  { type: "document", label: "Documentos" },
  { type: "insight", label: "Insights" },
  { type: "action", label: "Acciones" },
];
const PER_GROUP = 5;

// Jump-to actions, offered alongside the records. `roles` limits who sees one.
const ACTIONS = [
  { id: "new-property", title: "Nueva propiedad", subtitle: "Formulario de alta", href: "/admin/propiedades/nueva", roles: ["admin", "assistant"] },
  { id: "new-region", title: "Nueva región", subtitle: "Formulario de alta", href: "/admin/regiones/nueva", roles: ["admin", "assistant"] },
  { id: "new-document", title: "Subir documento", subtitle: "Documentos", href: "/admin/documentos/nueva", roles: ["admin", "assistant"] },
  { id: "new-insight", title: "Nuevo artículo", subtitle: "Insights", href: "/admin/insights/nueva", roles: ["admin", "assistant"] },
  { id: "leads", title: "Leads", subtitle: "Ir a la lista de leads", href: "/admin/leads" },
  { id: "map", title: "Mapas interactivos", subtitle: "Ir al mapa de propiedades", href: "/admin/mapas" },
  { id: "content", title: "Contenido del sitio", subtitle: "Textos y galería de Inicio", href: "/admin/contenido", roles: ["admin", "assistant"] },
  { id: "users", title: "Usuarios", subtitle: "Equipo y roles", href: "/admin/usuarios", roles: ["admin"] },
  { id: "settings", title: "Configuración del sitio", subtitle: "WhatsApp, correo, redes, dirección", href: "/admin/configuracion", roles: ["admin"] },
];

// "Querétaro" and "queretaro" must match each other.
const normalize = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

// Every word of the query has to appear somewhere; matches at the start of
// the title rank first, then anywhere in the title, then in the details.
function score(entry, words) {
  const title = normalize(entry.title);
  const rest = normalize(`${entry.subtitle} ${entry.terms || ""}`);
  let total = 0;
  for (const word of words) {
    if (title.startsWith(word)) total += 3;
    else if (title.includes(` ${word}`)) total += 2;
    else if (title.includes(word)) total += 1.5;
    else if (rest.includes(word)) total += 1;
    else return 0;
  }
  return total;
}

const TYPE_ICONS = {
  property: <><path d="M3 11 12 4l9 7v9H3z" /><path d="M9 20v-6h6v6" /></>,
  region: <><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></>,
  lead: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  document: <><path d="M14 3H6v18h12V7z" /><path d="M14 3v4h4" /></>,
  insight: <><path d="M4 19V5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2z" /><path d="M8 7h6M8 11h6" /></>,
  action: <path d="M5 12h14M13 6l6 6-6 6" />,
};

// Ctrl/⌘ + K search across the CRM: properties, regions, leads, documents,
// insights and quick actions. The index comes from /api/admin/search once
// per opening; filtering happens here as you type.
export default function GlobalSearch({ role }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [entries, setEntries] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const triggerRef = useRef(null);

  const openSearch = useCallback(() => {
    setOpen(true);
    setQuery("");
    setFilter("all");
    setActive(0);
    setLoadError("");
    fetch("/api/admin/search", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok || !data) throw new Error(data?.error || "No se pudo cargar la búsqueda.");
        setEntries(data.entries);
      })
      .catch((error) => setLoadError(error.message));
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  // The shortcut works from anywhere in the CRM.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) close();
        else openSearch();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, openSearch, close]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const actions = useMemo(
    () =>
      ACTIONS.filter((a) => !a.roles || a.roles.includes(role)).map((a) => ({ ...a, type: "action", terms: "" })),
    [role]
  );

  // Grouped, ranked results — flattened too, for the arrow keys.
  const { groups, flat } = useMemo(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    const pool = [...(entries || []), ...actions].filter((e) => filter === "all" || e.type === filter);
    let ranked;
    if (words.length === 0) {
      // Nothing typed yet: the latest leads and the quick actions.
      ranked = pool.filter((e) => e.type === "action" || e.type === "lead").map((e) => ({ e, s: 1 }));
    } else {
      ranked = pool.map((e) => ({ e, s: score(e, words) })).filter((r) => r.s > 0);
      ranked.sort((a, b) => b.s - a.s);
    }
    const limit = filter === "all" ? PER_GROUP : 50;
    const out = GROUPS.map((g) => ({ ...g, items: ranked.filter((r) => r.e.type === g.type).slice(0, limit).map((r) => r.e) })).filter(
      (g) => g.items.length > 0
    );
    return { groups: out, flat: out.flatMap((g) => g.items) };
  }, [query, filter, entries, actions]);

  useEffect(() => setActive(0), [query, filter]);

  // Keep the highlighted row in view.
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function go(entry) {
    if (!entry) return;
    setOpen(false);
    router.push(entry.href);
  }

  function onInputKey(e) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, flat.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(flat[active]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  }

  const chips = [{ type: "all", label: "Todo" }, ...GROUPS.filter((g) => g.type !== "action")];
  let index = -1;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={openSearch}
        className="flex w-full max-w-sm items-center gap-2 rounded-md border border-border bg-cream/40 px-3 py-2 text-left text-sm text-muted transition-colors hover:border-brand-600"
      >
        <SearchIcon className="h-4 w-4 shrink-0" />
        <span className="flex-1 truncate">Buscar propiedades, leads, documentos…</span>
        <kbd className="rounded border border-border bg-paper px-1.5 font-sans text-[11px] text-muted">Ctrl K</kbd>
      </button>

      {/* Portaled to <body>: the sticky topbar's stacking context sits under
          the sidebar, so the backdrop would not cover it from in here. */}
      {open &&
        createPortal(
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-charcoal/35 px-4 pt-[10vh]" onMouseDown={close}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Buscar en el CRM"
            onMouseDown={(e) => e.stopPropagation()}
            className="flex max-h-[75vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-paper shadow-[0_32px_64px_-20px_rgb(12_26_47/0.45)]"
          >
            <div className="flex items-center gap-3 border-b border-border px-5 py-4">
              <SearchIcon className="h-5 w-5 shrink-0 text-brand-600" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onInputKey}
                placeholder="Busca por nombre, ciudad, correo, teléfono…"
                role="combobox"
                aria-expanded="true"
                aria-controls="global-search-results"
                aria-activedescendant={flat[active] ? `gs-${active}` : undefined}
                aria-label="Buscar"
                className="flex-1 bg-transparent text-base text-charcoal placeholder:text-muted focus:outline-none"
              />
              <button type="button" onClick={close} className="rounded border border-border px-1.5 py-0.5 text-[11px] text-muted hover:text-charcoal">
                Esc
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 border-b border-border px-5 py-2.5 text-xs">
              {chips.map((c) => (
                <button
                  key={c.type}
                  type="button"
                  onClick={() => {
                    setFilter(c.type);
                    inputRef.current?.focus();
                  }}
                  aria-pressed={filter === c.type}
                  className={`rounded-full px-3 py-1 transition-colors ${
                    filter === c.type ? "bg-brand-600 text-white" : "border border-border text-ink hover:border-brand-600"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div ref={listRef} id="global-search-results" role="listbox" aria-label="Resultados" className="flex-1 overflow-y-auto pb-2">
              {loadError && <p className="px-5 py-3 text-sm text-red-600">{loadError}</p>}
              {!entries && !loadError && <p className="px-5 py-3 text-xs text-muted">Cargando registros…</p>}
              {entries && flat.length === 0 && (
                <p className="px-5 py-10 text-center text-sm text-muted">Sin resultados para «{query}».</p>
              )}
              {groups.map((group) => (
                <div key={group.type} role="group" aria-label={group.label}>
                  <p className="px-5 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                    {query.trim() || group.type !== "lead" ? group.label : "Leads recientes"}
                  </p>
                  {group.items.map((entry) => {
                    index += 1;
                    const i = index;
                    const selected = i === active;
                    const isAction = entry.type === "action";
                    return (
                      <div
                        key={`${entry.type}-${entry.id}`}
                        id={`gs-${i}`}
                        data-index={i}
                        role="option"
                        aria-selected={selected}
                        onMouseMove={() => active !== i && setActive(i)}
                        onClick={() => go(entry)}
                        className={`flex cursor-pointer items-center gap-3 px-5 py-2 ${selected ? "bg-brand-50" : ""}`}
                      >
                        <span
                          className={`flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-lg ${
                            isAction ? "bg-gold/20 text-gold-700" : entry.type === "lead" ? "bg-brand-100 text-brand-600" : "bg-brand-50 text-brand-600"
                          }`}
                        >
                          <svg className="h-[15px] w-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            {TYPE_ICONS[entry.type]}
                          </svg>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] text-charcoal">{entry.title}</span>
                          {entry.subtitle && <span className="block truncate text-xs text-muted">{entry.subtitle}</span>}
                        </span>
                        {selected && <span className="shrink-0 text-[11px] font-semibold text-brand-600">Enter ↵</span>}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-border bg-cream px-5 py-2.5 text-[11px] text-muted">
              <span>↑ ↓ moverse</span>
              <span>Enter abrir</span>
              <span>Esc cerrar</span>
              <span className="ml-auto">No hace falta escribir acentos</span>
            </div>
          </div>
        </div>,
          document.body
        )}
    </>
  );
}
