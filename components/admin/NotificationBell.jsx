"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BellIcon, WhatsAppIcon } from "@/components/ui/icons";

const POLL_MS = 60_000;

const TABS = [
  { id: "all", label: "Todo" },
  { id: "leads", label: "Leads" },
  { id: "team", label: "Equipo" },
  { id: "todos", label: "Pendientes" },
];

function timeAgo(iso) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "Ahora";
  if (minutes < 60) return `Hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Hace ${hours} h`;
  const days = Math.round(hours / 24);
  if (days === 1) return "Ayer";
  if (days < 7) return `Hace ${days} días`;
  return new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short" });
}

// Small stroke icons, one per kind of notification.
const ICONS = {
  lead_new: { wrap: "bg-brand-600 text-white", path: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M19 8v6M22 11h-6" /></> },
  lead_waiting: { wrap: "bg-amber-50 text-amber-700", path: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></> },
  todo_map: { wrap: "bg-red-50 text-red-700", path: <><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></> },
  todo_photo: { wrap: "bg-amber-50 text-amber-700", path: <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 8" /></> },
  todo_language: { wrap: "bg-amber-50 text-amber-700", path: <path d="M4 5h7M7.5 5v1.5c0 3-2 5.5-4 6.5M5.5 10c1 2 3 3.5 5.5 4M13 19l4-9 4 9M14.5 16h5" /> },
};

function KindIcon({ item }) {
  if (item.kind === "team") {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[13px] font-semibold text-brand-600">
        {(item.actor || "?").charAt(0).toUpperCase()}
      </span>
    );
  }
  const icon = ICONS[item.kind] || ICONS.todo_photo;
  return (
    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${icon.wrap}`}>
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {icon.path}
      </svg>
    </span>
  );
}

function GroupLabel({ children }) {
  return <p className="px-4 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">{children}</p>;
}

// The topbar bell: what needs the person's attention — new leads, leads left
// waiting, what the rest of the team changed, and site to-dos the CRM can
// detect by itself. Built in lib/adminNotifications.js.
export default function NotificationBell() {
  const pathname = usePathname();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("all");
  const [markedAt, setMarkedAt] = useState(null); // optimistic "read" while the server catches up
  const panelRef = useRef(null);
  const buttonRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/notifications", { cache: "no-store" });
      if (!res.ok) throw new Error();
      setData(await res.json());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  // Load on every CRM page change and every minute while the tab is visible.
  useEffect(() => {
    load();
  }, [load, pathname]);
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  // Close on a click outside or Escape (focus goes back to the bell).
  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => {
      if (!panelRef.current?.contains(e.target) && !buttonRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Close when navigating through one of the links.
  useEffect(() => setOpen(false), [pathname]);

  async function markAllRead() {
    setMarkedAt(Date.now());
    try {
      await fetch("/api/admin/notifications", { method: "POST" });
      await load();
    } finally {
      setMarkedAt(null);
    }
  }

  const items = (data?.items || []).map((i) => (markedAt ? { ...i, unread: false } : i));
  const todos = data?.todos || [];
  const unread = markedAt ? 0 : data?.unread || 0;
  const leadItems = items.filter((i) => i.group === "leads");
  const teamItems = items.filter((i) => i.group === "team");
  const counts = {
    all: unread,
    leads: leadItems.filter((i) => i.unread).length,
    team: teamItems.filter((i) => i.unread).length,
    todos: todos.length,
  };

  const shown = {
    leads: tab === "all" || tab === "leads" ? leadItems : [],
    team: tab === "all" || tab === "team" ? teamItems : [],
    todos: tab === "all" || tab === "todos" ? todos : [],
  };
  const nothing = !shown.leads.length && !shown.team.length && !shown.todos.length;

  const row = (item) => {
    const body = (
      <>
        <KindIcon item={item} />
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] text-charcoal">
            {item.kind === "team" ? (
              <>
                <span className="font-semibold">{item.actor}</span> {item.title.slice(item.actor.length + 1)} {item.text}
              </>
            ) : (
              <span className={item.kind?.startsWith("todo") ? "" : "font-semibold"}>{item.title}</span>
            )}
          </span>
          {item.kind !== "team" && item.text && <span className="mt-0.5 block text-xs text-ink">{item.text}</span>}
          {item.at && <span className="mt-1 block text-[11px] text-muted">{timeAgo(item.at)}</span>}
        </span>
        {item.unread && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-600" aria-label="Sin leer" />}
      </>
    );
    const base = `flex gap-3 px-4 py-2.5 ${item.unread ? "bg-brand-50" : ""}`;
    return (
      <li key={item.id}>
        {item.href ? (
          <Link href={item.href} onClick={() => setOpen(false)} className={`${base} transition-colors hover:bg-cream`}>
            {body}
          </Link>
        ) : (
          <div className={base}>{body}</div>
        )}
        {item.whatsapp && (
          <div className={`flex gap-2 pb-2.5 pl-[60px] pr-4 ${item.unread ? "bg-brand-50" : ""}`}>
            <Link href={item.href} onClick={() => setOpen(false)} className="rounded-md bg-brand-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-brand-700">
              Abrir lead
            </Link>
            <a
              href={item.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-brand-100 bg-paper px-2.5 py-1 text-[11px] font-semibold text-brand-600 hover:border-brand-600"
            >
              <WhatsAppIcon className="h-3 w-3" /> WhatsApp
            </a>
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={unread ? `Notificaciones, ${unread} sin leer` : "Notificaciones"}
        className={`relative flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
          open ? "bg-brand-50 text-brand-600" : "text-muted hover:bg-brand-50 hover:text-brand-600"
        }`}
      >
        <BellIcon className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute right-0.5 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-paper bg-red-700 px-1 text-[10px] font-semibold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <section
          ref={panelRef}
          role="dialog"
          aria-label="Notificaciones"
          className="absolute right-0 top-12 z-30 w-[420px] overflow-hidden rounded-xl border border-border bg-paper shadow-[0_24px_48px_-16px_rgb(12_26_47/0.28)]"
        >
          <div className="flex items-center justify-between px-4 pt-4">
            <h2 className="font-serif text-[15px] font-semibold text-charcoal">Notificaciones</h2>
            <button
              type="button"
              onClick={markAllRead}
              disabled={!unread}
              className="py-1 text-xs text-brand-600 hover:underline disabled:text-muted disabled:no-underline"
            >
              Marcar todo como leído
            </button>
          </div>

          <div role="tablist" className="mt-2 flex gap-5 border-b border-border px-4 text-xs font-medium">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`-mb-px border-b-2 py-2 ${
                  tab === t.id ? "border-brand-600 text-charcoal" : "border-transparent text-muted hover:text-charcoal"
                }`}
              >
                {t.label}
                {counts[t.id] > 0 && ` · ${counts[t.id]}`}
              </button>
            ))}
          </div>

          <div className="max-h-[min(70vh,560px)] overflow-y-auto pb-2">
            {!data && !failed && <p className="p-6 text-center text-sm text-muted">Cargando…</p>}
            {failed && !data && <p className="p-6 text-center text-sm text-red-600">No se pudieron cargar las notificaciones.</p>}
            {data && nothing && (
              <p className="p-8 text-center text-sm text-muted">
                {tab === "todos" ? "Sin pendientes. El sitio está en orden." : "Todo al día. No hay nada nuevo."}
              </p>
            )}
            {shown.leads.length > 0 && (
              <>
                {tab === "all" && <GroupLabel>Leads</GroupLabel>}
                <ul>{shown.leads.map(row)}</ul>
              </>
            )}
            {shown.todos.length > 0 && (
              <>
                {tab === "all" && <GroupLabel>Pendientes del sitio</GroupLabel>}
                <ul>{shown.todos.map(row)}</ul>
              </>
            )}
            {shown.team.length > 0 && (
              <>
                {tab === "all" && <GroupLabel>Equipo · últimos 7 días</GroupLabel>}
                <ul>{shown.team.map(row)}</ul>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border bg-cream px-4 py-3 text-xs">
            <Link href="/admin" className="font-medium text-brand-600 hover:underline">
              Ver toda la actividad
            </Link>
            <span className="text-muted">Los leads nuevos también llegan por correo</span>
          </div>
        </section>
      )}
    </div>
  );
}
