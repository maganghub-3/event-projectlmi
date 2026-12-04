"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import Icon from "@/app/landing/Icon";
import notify from "@/lib/sweetalert";
import { clearSession } from "@/lib/session";
import { authFetch, clearToken, getToken } from "@/lib/authClient";
import {
  ADMIN_NAV_ITEMS,
  BUYER_NAV_ITEMS,
  EO_NAV_ITEMS,
  buildAdminNavItems,
  buildBuyerNavItems,
  buildEoEventNavItems,
  resolveActiveNavId,
} from "@/constants/dashboard-nav";

export {
  ADMIN_NAV_ITEMS,
  BUYER_NAV_ITEMS,
  EO_NAV_ITEMS,
  buildAdminNavItems,
  buildBuyerNavItems,
  buildEoEventNavItems,
  resolveActiveNavId,
};

export default function Sidebar({
  sidebarOpen = false,
  setSidebarOpen = () => {},
  activeItem,
  setActiveItem,
  navItems = ADMIN_NAV_ITEMS,
  homeHref = "/dashboard-admin",
  user = {
    name: "Super Administrator",
    email: "admin@lmi.id",
    role: "Super Admin",
    avatar: "SA",
  },
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [openGroups, setOpenGroups] = useState({});
  const resolvedActiveItem =
    activeItem ?? resolveActiveNavId(navItems, pathname);

  const toggleGroup = (id, currentlyOpen) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !currentlyOpen }));
  };

  const handleLogout = async () => {
    const confirmed = await notify.confirm({
      title: "Keluar dari Dashboard?",
      text: "Anda akan keluar dari sesi ini dan diarahkan ke halaman login.",
      confirmText: "Ya, Keluar",
      cancelText: "Batal",
      danger: true,
    });

    if (confirmed) {
      if (getToken()) {
        await authFetch("/api/logout", { method: "POST" }).catch(() => null);
      }
      clearSession();
      clearToken();
      notify.toast("Berhasil keluar dari akun.");
      router.push("/authentication/login");
    }
  };

  return (
    <>
      {/* Backdrop Mobile Drawer */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm lg:hidden transition-opacity"
          aria-hidden="true"
          />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-72 bg-brand-700 text-slate-300 flex flex-col transition-transform duration-200 ease-out lg:translate-x-0 border-r border-gold contain:[layout_style_paint] ${
          sidebarOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        }`}
      >
        {/* Sidebar Header / Logo */}
        <div className="h-18 shrink-0 px-6 flex items-center justify-between border-b border-gold/80">
          <Link href={homeHref} prefetch={false} className="flex items-center gap-2.5 group" aria-label="LMI Event - Beranda">
            <Image
              src="/images/lmi-logo.png"
              alt="LMI Event - Lembaga Manajemen Infaq"
              width={112}
              height={54}
              className="h-auto w-28"
            />
          </Link>

          {/* Mobile close button */}
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            aria-label="Tutup menu navigasi"
          >
            <Icon name="close" className="w-5 h-5" />
          </button>
        </div>

        {/* Sidebar Nav Items */}
        <nav className="flex-1 min-h-0 overflow-y-auto px-4 py-3.5 space-y-4 scrollbar-none [&::-webkit-scrollbar]:hidden">
          {navItems.map((section, sIdx) => (
            <div key={sIdx} className="space-y-1">
              <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-gold">
                {section.title}
              </p>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const hasChildren = Array.isArray(item.children) && item.children.length > 0;
                  const childActive =
                    hasChildren &&
                    item.children.some((child) => child.id === resolvedActiveItem);
                  const isActive = resolvedActiveItem === item.id || childActive;

                  if (hasChildren) {
                    const isOpen = openGroups[item.id] ?? isActive;
                    return (
                      <div key={item.id} className="space-y-0.5">
                        <button
                          type="button"
                          onClick={() => toggleGroup(item.id, isOpen)}
                          aria-expanded={isOpen}
                          className={`w-full flex items-center justify-between px-3.5 py-2 rounded-xl font-semibold text-xs transition-colors duration-100 group cursor-pointer ${
                            isActive
                              ? "bg-brand-600 text-white shadow-md shadow-brand-600/25"
                              : "text-slate-300 hover:text-white hover:bg-brand-600/70"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Icon
                              name={item.icon}
                              className={`w-4 h-4 shrink-0 ${
                                isActive ? "text-white" : "text-slate-300 group-hover:text-white"
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {item.badge && (
                              <span
                                className={`px-2 py-0.5 text-[10px] font-extrabold rounded-full ${
                                  item.badgeColor || (isActive ? "bg-white/20 text-white" : "bg-slate-800 text-slate-300")
                                }`}
                              >
                                {item.badge}
                              </span>
                            )}
                            <Icon
                              name="chevronDown"
                              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                                isOpen ? "rotate-180" : ""
                              } ${isActive ? "text-white" : "text-slate-300"}`}
                            />
                          </div>
                        </button>

                        {isOpen && (
                          <div className="ml-5 pl-3 border-l border-white/15 space-y-0.5 py-0.5">
                            {item.children.map((child) => {
                              const isChildActive = resolvedActiveItem === child.id;
                              return (
                                <Link
                                  key={child.id}
                                  href={child.href}
                                  prefetch={false}
                                  onClick={() => {
                                    setActiveItem?.(child.id);
                                    setSidebarOpen(false);
                                  }}
                                  className={`flex items-center justify-between px-3 py-1.5 rounded-lg font-semibold text-[11px] transition-colors duration-100 ${
                                    isChildActive
                                      ? "bg-white/15 text-white font-bold"
                                      : "text-slate-300/90 hover:text-white hover:bg-white/10"
                                  }`}
                                >
                                  <span className="truncate">{child.label}</span>
                                  {child.badge && (
                                    <span
                                      className={`px-1.5 py-0.5 text-[10px] font-extrabold rounded-full ${
                                        child.badgeColor || "bg-white/20 text-white"
                                      }`}
                                    >
                                      {child.badge}
                                    </span>
                                  )}
                                </Link>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  }

                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      prefetch={false}
                      onClick={() => {
                        setActiveItem?.(item.id);
                        setSidebarOpen(false);
                      }}
                      className={`flex items-center justify-between px-3.5 py-2 rounded-xl font-semibold text-xs transition-colors duration-100 group ${
                        isActive
                          ? "bg-brand-600 text-white shadow-md shadow-brand-600/25"
                          : "text-slate-300 hover:text-white hover:bg-brand-600/70"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Icon
                          name={item.icon}
                          className={`w-4 h-4 ${
                            isActive ? "text-white" : "text-slate-300 group-hover:text-white"
                          }`}
                        />
                        <span>{item.label}</span>
                      </div>
                      {item.badge && (
                        <span
                          className={`px-2 py-0.5 text-[10px] font-extrabold rounded-full ${
                            item.badgeColor || (isActive ? "bg-white/20 text-white" : "bg-slate-800 text-slate-300")
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Link Balik ke Web Publik */}
          <div className="pt-2 border-t border-gold/80">
            
          </div>
        </nav>

        {/* Sidebar Footer User Info */}
        <div className="shrink-0 p-3.5 border-t border-gold/80 bg-brand-700/40">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {user.avatarUrl ? (
                String(user.avatarUrl).startsWith("/") ? (
                  <Image
                    src={user.avatarUrl}
                    alt={user.name}
                    width={36}
                    height={36}
                    className="w-9 h-9 rounded-xl object-cover shrink-0 ring-2 ring-white/25 shadow-inner"
                  />
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="w-9 h-9 rounded-xl object-cover shrink-0 ring-2 ring-white/25 shadow-inner"
                  />
                )
              ) : (
                <div className="w-9 h-9 rounded-xl bg-linear-to-tr from-brand-500 to-purple-600 flex items-center justify-center text-white font-extrabold text-sm shrink-0 shadow-inner">
                  {user.avatar}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">{user.name}</p>
                {user.caption && (
                  <p className="text-[10px] font-semibold text-brand-200 truncate">
                    {user.caption}
                  </p>
                )}
                <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition shrink-0"
              title="Keluar dari akun"
              aria-label="Logout"
            >
              <Icon name="logout" className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
