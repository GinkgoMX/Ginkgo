"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin/configuracion", label: "Datos de contacto" },
  { href: "/admin/configuracion/apariencia", label: "Apariencia" },
];

// Sections of Configuración (admin only).
export default function SettingsTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Secciones de Configuración" className="mb-6 flex gap-6 border-b border-border text-sm font-medium">
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`-mb-px border-b-2 pb-3 transition-colors ${
              active ? "border-brand-600 text-charcoal" : "border-transparent text-muted hover:text-charcoal"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
