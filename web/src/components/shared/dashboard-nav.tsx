"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Megaphone, QrCode, ShieldCheck, Users } from "lucide-react";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: "workers" | "convocatorias" | "checkin" | "admins";
};

const iconMap = {
  workers: Users,
  convocatorias: Megaphone,
  checkin: QrCode,
  admins: ShieldCheck,
};

export function DashboardNav({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const pathname = usePathname();

  const items: NavItem[] = [
    { href: "/dashboard/trabajadores", label: "Trabajadores", icon: "workers" },
    {
      href: "/dashboard/convocatorias",
      label: "Flyers y Convocatorias",
      icon: "convocatorias",
    },
    {
      href: "/dashboard/ingreso",
      label: "Control de Ingreso (QR)",
      icon: "checkin",
    },
  ];

  if (isSuperAdmin) {
    items.push({
      href: "/dashboard/admins",
      label: "Administradores",
      icon: "admins",
    });
  }

  return (
    <nav className="flex flex-col gap-1">
      {items.map((item) => {
        const Icon = iconMap[item.icon];
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            )}
          >
            <Icon className={cn("size-4 shrink-0", active && "text-success")} />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
