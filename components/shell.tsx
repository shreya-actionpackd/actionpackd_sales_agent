"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import type { PublicUser } from "@/lib/types";

const NAV = [
  {
    section: "Operate",
    items: [
      { href: "/", label: "Dashboard" },
      { href: "/today", label: "Today" },
      { href: "/leads", label: "Leads" },
      { href: "/sequences", label: "Sequences" },
      { href: "/outreach", label: "Outreach" },
      { href: "/ingest", label: "Ingest" },
    ],
  },
  {
    section: "Plan",
    items: [
      { href: "/calendar", label: "Calendar" },
      { href: "/tracker", label: "Tracker" },
    ],
  },
  {
    section: "Commercial",
    items: [
      { href: "/pricing", label: "Pricing" },
      { href: "/estimator", label: "Estimator" },
      { href: "/quotes", label: "Quotes" },
      { href: "/campaigns", label: "Campaigns" },
      { href: "/money", label: "Money" },
    ],
  },
  {
    section: "System",
    items: [
      { href: "/reports", label: "Reports" },
      { href: "/assistant", label: "Assistant" },
      { href: "/settings", label: "Settings" },
    ],
  },
];

export function Shell({
  user,
  brandName,
  logoUrl,
  accent,
  modeLabel,
  children,
}: {
  user: PublicUser;
  brandName: string;
  logoUrl: string;
  accent: string;
  modeLabel: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const stored = localStorage.getItem("aps-collapsed");
    if (stored === "1") setCollapsed(true);
    const current = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    setTheme(current);
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("aps-theme", next);
    setTheme(next);
  }

  function toggleCollapse() {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem("aps-collapsed", next ? "1" : "0");
  }

  async function logout() {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  function active(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className={`shell${collapsed ? " collapsed" : ""}${open ? " nav-open" : ""}`} style={{ "--accent": accent } as React.CSSProperties}>
      <aside className="sidebar">
        <div className="brand">
          <img src={logoUrl} alt="" />
          <span className="brand-name">{brandName}</span>
        </div>
        <nav className="nav">
          {NAV.map((group) => (
            <div key={group.section}>
              <div className="nav-section">{group.section}</div>
              {group.items.map((item) => (
                <Link key={item.href} href={item.href} className={active(item.href) ? "active" : ""} onClick={() => setOpen(false)}>
                  <span className="dot" />
                  <em>{item.label}</em>
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="side-foot">
          <button className="icon-btn" type="button" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={toggleCollapse}>
            {collapsed ? "»" : "«"}
          </button>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="row">
            <button className="ghost menu" type="button" onClick={() => setOpen((value) => !value)}>
              Menu
            </button>
            <span className="pill">{modeLabel}</span>
          </div>
          <div className="who">
            <button className="ghost" type="button" onClick={toggleTheme}>
              {theme === "dark" ? "Light" : "Dark"}
            </button>
            <div className="avatar" aria-hidden>
              {user.name.slice(0, 1)}
            </div>
            <div>
              <strong>{user.name}</strong>
              <div className="label">{user.role}</div>
            </div>
            <button className="ghost" type="button" onClick={() => void logout()}>
              Sign out
            </button>
          </div>
        </header>
        <div className="page">{children}</div>
      </div>
    </div>
  );
}
