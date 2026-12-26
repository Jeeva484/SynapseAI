"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import {
  BrainCircuit,
  FileText,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  UserPlus,
  X,
  ArrowUpRight,
} from "lucide-react";
import { API_URL } from "@/lib/api";

interface AppShellProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  fullHeight?: boolean;
}

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/chat", label: "AI Assistant", icon: MessageSquareText },
  { href: "/documents", label: "Documents", icon: FileText },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({
  children,
  title,
  subtitle,
  actions,
  fullHeight = false,
}: AppShellProps) {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    queueMicrotask(() => setMobileOpen(false));
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const userEmail = session?.user?.email;
  const userInitial = userEmail ? userEmail.charAt(0).toUpperCase() : "G";

  const sidebarContent = (isMobile = false) => {
    const isCollapsed = collapsed && !isMobile;
    return (
      <div className="flex h-full flex-col">
        {/* Brand header */}
        <div
          className={`flex h-16 items-center border-b border-white/[0.08] px-4 ${
            isCollapsed ? "justify-center" : "justify-between"
          }`}
        >
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none"
            title="SynapseAI Home"
          >
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-600 shadow-[0_8px_24px_rgba(124,58,237,0.3)]">
              <BrainCircuit className="h-4.5 w-4.5 text-white" />
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <p className="text-sm font-bold tracking-tight text-white">SynapseAI</p>
                <p className="text-[11px] text-slate-400">Knowledge Studio</p>
              </div>
            )}
          </Link>

          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            !isCollapsed && (
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )
          )}
        </div>

        {isCollapsed && !isMobile && (
          <div className="flex justify-center border-b border-white/[0.06] py-2">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Primary navigation */}
        <nav aria-label="Main workspace navigation" className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname?.startsWith(item.href));
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                title={isCollapsed ? item.label : undefined}
                className={`flex min-h-[42px] items-center gap-3 rounded-xl px-3 text-sm font-medium transition ${
                  active
                    ? "bg-violet-500/15 text-violet-200 ring-1 ring-violet-400/25"
                    : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-100"
                } ${isCollapsed ? "justify-center px-0" : ""}`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? "text-violet-400" : ""}`} />
                {!isCollapsed && <span>{item.label}</span>}
              </Link>
            );
          })}

          <div className="pt-3 mt-3 border-t border-white/[0.06]">
            <a
              href={`${API_URL}/docs`}
              target="_blank"
              rel="noreferrer"
              title={isCollapsed ? "API Documentation" : undefined}
              className={`flex min-h-[40px] items-center gap-3 rounded-xl px-3 text-xs font-medium text-slate-400 transition hover:bg-white/[0.05] hover:text-slate-200 ${
                isCollapsed ? "justify-center px-0" : ""
              }`}
            >
              <ArrowUpRight className="h-4 w-4 shrink-0" />
              {!isCollapsed && <span>API Docs</span>}
            </a>
          </div>
        </nav>

        {/* Account footer */}
        <div className="border-t border-white/[0.08] p-3">
          {status === "authenticated" && userEmail ? (
            <div
              className={`flex items-center gap-2.5 rounded-xl bg-white/[0.03] p-2.5 ${
                isCollapsed ? "justify-center" : "justify-between"
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-violet-600/30 text-xs font-bold text-violet-200 ring-1 ring-violet-400/30">
                  {userInitial}
                </div>
                {!isCollapsed && (
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-slate-200">{userEmail}</p>
                    <p className="text-[11px] text-emerald-400">Signed in</p>
                  </div>
                )}
              </div>
              {!isCollapsed && (
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/" })}
                  aria-label="Sign out"
                  title="Sign out"
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/[0.08] hover:text-red-300"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              {!isCollapsed && (
                <div className="px-2 py-1">
                  <p className="text-xs font-medium text-slate-300">Guest workspace</p>
                  <p className="text-[11px] text-slate-500">Sign in to save history</p>
                </div>
              )}
              <Link
                href="/login"
                title={isCollapsed ? "Sign in" : undefined}
                className={`flex min-h-[38px] items-center gap-2.5 rounded-xl bg-violet-600/90 px-3 text-xs font-semibold text-white transition hover:bg-violet-500 ${
                  isCollapsed ? "justify-center px-0" : ""
                }`}
              >
                <LogIn className="h-3.5 w-3.5 shrink-0" />
                {!isCollapsed && <span>Sign in</span>}
              </Link>
              {!isCollapsed && (
                <Link
                  href="/register"
                  className="flex min-h-[36px] items-center gap-2.5 rounded-xl border border-white/[0.1] px-3 text-xs font-medium text-slate-300 transition hover:bg-white/[0.05] hover:text-white"
                >
                  <UserPlus className="h-3.5 w-3.5 shrink-0" />
                  <span>Create account</span>
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-[#090a0f] text-slate-100">
      {/* Desktop sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-white/[0.08] bg-[#0e1017] transition-all duration-200 md:block ${
          collapsed ? "w-[72px]" : "w-[256px]"
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-[272px] max-w-[82vw] border-r border-white/[0.08] bg-[#0e1017] shadow-2xl">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className={`flex min-w-0 flex-1 flex-col ${fullHeight ? "h-dvh overflow-hidden" : ""}`}>
        {(title || actions) && (
          <header className="flex shrink-0 items-center justify-between gap-4 border-b border-white/[0.08] bg-[#090a0f]/90 px-4 py-3.5 backdrop-blur sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-lg border border-white/[0.1] bg-white/[0.03] p-2 text-slate-300 hover:bg-white/[0.08] md:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                {title && (
                  <h1 className="truncate text-base font-semibold tracking-tight text-white sm:text-lg">
                    {title}
                  </h1>
                )}
                {subtitle && (
                  <p className="truncate text-xs text-slate-400">{subtitle}</p>
                )}
              </div>
            </div>
            {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
          </header>
        )}

        {!title && !actions && (
          <div className="flex items-center border-b border-white/[0.08] px-4 py-3 md:hidden">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-white/[0.1] bg-white/[0.03] p-2 text-slate-300"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="ml-3 text-sm font-bold text-white">SynapseAI</span>
          </div>
        )}

        <main
          className={`min-w-0 flex-1 ${
            fullHeight ? "min-h-0 overflow-hidden" : "px-4 py-6 sm:px-6 lg:px-8"
          }`}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
