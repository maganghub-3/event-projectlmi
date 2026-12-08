"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import Icon from "@/app/landing/Icon";
import SidebarBadge, {
  buildSidebarBadgeDescription,
} from "@/components/layout/sidebar-badge";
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

function resolveItemBadgeData(item, countMap) {
  if (item.countKey && countMap) {
    const entry = countMap[item.countKey];
    return {
      count: Number(entry?.count || 0),
      overdue: Number(entry?.overdue || 0),
      label: item.badgeLabel || "tugas menunggu tinjauan",
    };
  }
  if (item.badge) {
    const numeric = Number(String(item.badge).replace(/\D/g, ""));
    if (numeric > 0) {
      return {
        count: numeric,
        overdue: Number(item.overdue || 0),
        label: item.badgeLabel || "item menunggu",
      };
    }
  }
  return { count: 0, overdue: 0, label: item.badgeLabel || "" };
}

function resolveGroupBadgeData(item, countMap) {
  if (Array.isArray(item.children) && countMap) {
    // TODO: Konfirmasi ke backend apakah satu EO dapat masuk lebih dari satu submenu
    // antrean sekaligus agar penjumlahan induk tidak menghitung ganda.
    let totalCount = 0;
    let totalOverdue = 0;
    for (const child of item.children) {
      if (!child.countKey) continue;
      const entry = countMap[child.countKey];
      totalCount += Number(entry?.count || 0);
      totalOverdue += Number(entry?.overdue || 0);
    }
    return {
      count: totalCount,
      overdue: totalOverdue,
      label: item.badgeLabel || "tugas menunggu tinjauan",
    };
  }
  return resolveItemBadgeData(item, countMap);
}

function SidebarTooltip({ text }) {
  if (!text) return null;
  return (
    <span
      role="tooltip"
      className="pointer-events-none invisible absolute right-1 top-full z-50 mt-1 max-w-56 whitespace-normal rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-left text-[11px] font-medium leading-snug text-white opacity-0 shadow-lg transition-opacity duration-150 motion-reduce:transition-none group-hover/nav:visible group-hover/nav:opacity-100 group-focus-visible/nav:visible group-focus-visible/nav:opacity-100"
    >
      {text}
    </span>
  );
}

export default function Sidebar({
  sidebarOpen = false,
  setSidebarOpen = () => {},
  activeItem,
  setActiveItem,
  navItems = ADMIN_NAV_ITEMS,
  countMap = null,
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
        className={`fixed top-0 bottom-0 left-0 z-50 w-72 bg-brand-700 text-slate-300 flex flex-col transition-transform duration-200 ease-out motion-reduce:transition-none lg:translate-x-0 border-r border-gold contain:[layout_style_paint] ${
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
              loading="eager"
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
                    const parentBadge = resolveGroupBadgeData(item, countMap);
                    // Lencana induk hanya tampil saat submenu tertutup agar angka tidak ganda.
                    const showParentBadge = !isOpen && parentBadge.count > 0;
                    const parentTooltip = showParentBadge
                      ? buildSidebarBadgeDescription(parentBadge)
                      : "";

                    return (
                      <div key={item.id} className="space-y-0.5">
                        <button
                          type="button"
                          onClick={() => toggleGroup(item.id, isOpen)}
                          aria-expanded={isOpen}
                          title={parentTooltip || undefined}
                          className={`group/nav relative w-full flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl font-semibold text-xs transition-colors duration-100 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 cursor-pointer ${
                            isActive
                              ? "bg-brand-600 text-white shadow-md shadow-brand-600/25"
                              : "text-slate-300 hover:text-white hover:bg-brand-600/70"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <Icon
                              name={item.icon}
                              className={`w-4 h-4 shrink-0 ${
                                isActive
                                  ? "text-white"
                                  : "text-slate-300 group-hover/nav:text-white"
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {showParentBadge && (
                              <SidebarBadge
                                count={parentBadge.count}
                                overdue={parentBadge.overdue}
                                label={parentBadge.label}
                              />
                            )}
                            <Icon
                              name="chevronDown"
                              className={`w-3.5 h-3.5 transition-transform duration-200 motion-reduce:transition-none ${
                                isOpen ? "rotate-180" : ""
                              } ${isActive ? "text-white" : "text-slate-300"}`}
                            />
                          </div>
                          <SidebarTooltip text={parentTooltip} />
                        </button>

                        {isOpen && (
                          <div className="ml-5 pl-3 border-l border-white/15 space-y-0.5 py-0.5">
                            {item.children.map((child) => {
                              const isChildActive = resolvedActiveItem === child.id;
                              const childBadge = resolveItemBadgeData(child, countMap);
                              const childTooltip =
                                childBadge.count > 0
                                  ? buildSidebarBadgeDescription(childBadge)
                                  : "";

                              return (
                                <Link
                                  key={child.id}
                                  href={child.href}
                                  prefetch={false}
                                  title={childTooltip || undefined}
                                  onClick={() => {
                                    setActiveItem?.(child.id);
                                    setSidebarOpen(false);
                                  }}
                                  className={`group/nav relative flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg font-semibold text-[11px] transition-colors duration-100 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 ${
                                    isChildActive
                                      ? "bg-white/15 text-white font-bold"
                                      : "text-slate-300/90 hover:text-white hover:bg-white/10"
                                  }`}
                                >
                                  <span className="min-w-0 flex-1 truncate">
                                    {child.label}
                                  </span>
                                  {childBadge.count > 0 && (
                                    <SidebarBadge
                                      count={childBadge.count}
                                      overdue={childBadge.overdue}
                                      label={childBadge.label}
                                    />
                                  )}
                                  <SidebarTooltip text={childTooltip} />
                                </Link>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  }

                  const itemBadge = resolveItemBadgeData(item, countMap);
                  const itemTooltip =
                    itemBadge.count > 0
                      ? buildSidebarBadgeDescription(itemBadge)
                      : "";

                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      prefetch={false}
                      title={itemTooltip || undefined}
                      onClick={() => {
                        setActiveItem?.(item.id);
                        setSidebarOpen(false);
                      }}
                      className={`group/nav relative flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl font-semibold text-xs transition-colors duration-100 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 ${
                        isActive
                          ? "bg-brand-600 text-white shadow-md shadow-brand-600/25"
                          : "text-slate-300 hover:text-white hover:bg-brand-600/70"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <Icon
                          name={item.icon}
                          className={`w-4 h-4 shrink-0 ${
                            isActive
                              ? "text-white"
                              : "text-slate-300 group-hover/nav:text-white"
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </div>
                      {itemBadge.count > 0 && (
                        <SidebarBadge
                          count={itemBadge.count}
                          overdue={itemBadge.overdue}
                          label={itemBadge.label}
                        />
                      )}
                      <SidebarTooltip text={itemTooltip} />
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
