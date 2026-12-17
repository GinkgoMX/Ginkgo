import GlobalSearch from "./GlobalSearch";
import NotificationBell from "./NotificationBell";

const ROLE_LABELS = {
  admin: "Administrador",
  assistant: "Asistente",
  viewer: "Solo lectura",
};

export default function Topbar({ userName, userEmail, role }) {
  const initial = (userName || userEmail || "?").charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-6 border-b border-border bg-paper px-6 shadow-sm">
      <GlobalSearch role={role} />

      <div className="flex items-center gap-4">
        <NotificationBell />

        <div className="flex items-center gap-3 border-l border-border pl-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white">
            {initial}
          </div>
          <div className="leading-tight">
            <p className="text-sm font-medium text-charcoal">{userName || userEmail}</p>
            <p className="text-xs text-muted">{ROLE_LABELS[role] || role}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
