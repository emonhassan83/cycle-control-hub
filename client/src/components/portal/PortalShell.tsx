"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Alert, Avatar, Badge, Drawer, Dropdown, Layout, Menu, type MenuProps } from "antd";
import { Bell, ExternalLink, LogOut, Menu as MenuIcon, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Suspense, useMemo, useState } from "react";
import { Logo } from "@/components/layout/Logo";
import { portals, roleLabels } from "@/config/portals";
import { markAllNotificationsRead, markNotificationRead } from "@/lib/actions/account";
import { signOut } from "@/lib/auth-actions";
import { formatDate } from "@/lib/utils";
import type { NotificationItem, Role, SessionUser } from "@/types";

const { Sider, Header, Content } = Layout;

function useNav(role: Role) {
  const pathname = usePathname();
  const config = portals[role];
  const allItems = config.nav.flatMap((g) => g.items);
  // Longest matching href wins so nested pages highlight their section.
  const selected =
    allItems
      .filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
      .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? config.base;

  const items: MenuProps["items"] = config.nav.map((group, gi) => {
    const children = group.items.map((i) => ({
      key: i.href,
      icon: <i.icon className="h-4 w-4" aria-hidden="true" />,
      label: <Link href={i.href}>{i.label}</Link>,
    }));
    return group.title ? { type: "group" as const, key: `g${gi}`, label: group.title, children } : { type: "group" as const, key: `g${gi}`, children };
  });

  return { config, selected, items };
}

function SideMenu({ role, collapsed, onNavigate }: { role: Role; collapsed: boolean; onNavigate?: () => void }) {
  const { config, selected, items } = useNav(role);
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2 border-b border-white/10 px-5">
        {collapsed ? (
          <Link href={config.base} aria-label="CycleHub" className="mx-auto">
            <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true">
              <circle cx="16" cy="16" r="13" fill="none" stroke="#c9a24a" strokeWidth="3" />
              <circle cx="16" cy="16" r="4" fill="#c9a24a" />
            </svg>
          </Link>
        ) : (
          <Logo tone="light" href={config.base} className="[&_span]:text-[22px]" />
        )}
      </div>
      {!collapsed && <p className="eyebrow px-6 pb-1 pt-5 text-[10px] text-brass">{config.label} portal</p>}
      <nav className="flex-1 overflow-y-auto py-2" aria-label={`${config.label} navigation`}>
        <Menu theme="dark" mode="inline" selectedKeys={[selected]} items={items} inlineCollapsed={collapsed} onClick={onNavigate} />
      </nav>
      {!collapsed && (
        <div className="border-t border-white/10 p-4">
          <Link href="/" className="flex items-center gap-2 text-xs text-white/60 hover:text-white">
            <ExternalLink className="h-3.5 w-3.5" /> View storefront
          </Link>
        </div>
      )}
    </div>
  );
}

function DeniedNotice() {
  const params = useSearchParams();
  if (params.get("denied") !== "1") return null;
  return (
    <Alert
      type="warning"
      showIcon
      closable
      className="mb-6"
      title="That area belongs to a different role, so we brought you to your own dashboard."
    />
  );
}

export function PortalShell({
  user,
  notifications,
  children,
}: {
  user: SessionUser;
  notifications: NotificationItem[];
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const router = useRouter();
  // Ids marked read in this session, so the badge updates before the server data refreshes.
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set());
  const isRead = (n: NotificationItem) => n.read || readIds.has(n.id);
  const unread = notifications.filter((n) => !isRead(n)).length;

  const onNotificationClick: MenuProps["onClick"] = async ({ key }) => {
    if (key === "read-all") {
      setReadIds(new Set(notifications.map((n) => n.id)));
      await markAllNotificationsRead();
    } else {
      const n = notifications.find((x) => x.id === key);
      if (!n || isRead(n)) return;
      setReadIds((prev) => new Set(prev).add(n.id));
      await markNotificationRead(n.id);
    }
    router.refresh();
  };

  const notificationMenu: MenuProps["items"] = useMemo(() => {
    if (notifications.length === 0) return [{ key: "empty", disabled: true, label: <p className="py-1 text-sm text-muted">No notifications yet</p> }];
    const items: NonNullable<MenuProps["items"]> = notifications.slice(0, 5).map((n) => ({
        key: n.id,
        label: (
          <div className="max-w-xs py-1">
            <p className={`text-sm ${n.read || readIds.has(n.id) ? "font-medium text-muted" : "font-semibold"}`}>{n.title}</p>
            <p className="text-xs text-muted">{n.body}</p>
            <p className="mt-1 text-[11px] text-muted">{formatDate(n.at, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</p>
          </div>
        ),
      }));
    if (notifications.some((n) => !n.read && !readIds.has(n.id))) {
      items.push({ type: "divider" }, { key: "read-all", label: <span className="text-sm font-semibold">Mark all as read</span> });
    }
    return items;
  }, [notifications, readIds]);

  const userMenu: MenuProps["items"] = [
    { key: "who", label: <div className="py-1"><p className="font-semibold">{user.name}</p><p className="text-xs text-muted">{user.email}</p></div>, disabled: true },
    { type: "divider" },
    {
      key: "signout",
      icon: <LogOut className="h-4 w-4" />,
      // Called from the menu's onClick: a <form> inside the dropdown is unmounted when the menu
      // closes, and Safari then drops the submit.
      label: "Sign out",
    },
  ];
  const onUserMenuClick: MenuProps["onClick"] = ({ key }) => {
    if (key === "signout") void signOut();
  };

  return (
    <Layout className="min-h-screen">
      <Sider
        width={256}
        collapsedWidth={72}
        collapsed={collapsed}
        trigger={null}
        className="!fixed inset-y-0 left-0 z-30 hidden lg:block"
      >
        <SideMenu role={user.role} collapsed={collapsed} />
      </Sider>

      <Drawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        placement="left"
        size={280}
        closable={false}
        styles={{ body: { padding: 0, background: "#0e0f11" } }}
      >
        <SideMenu role={user.role} collapsed={false} onNavigate={() => setMobileOpen(false)} />
      </Drawer>

      <Layout className={collapsed ? "min-w-0 lg:!ml-[72px]" : "min-w-0 lg:!ml-64"} style={{ transition: "margin 200ms ease" }}>
        <Header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line !px-4 sm:!px-6">
          <button
            type="button"
            className="flex h-9 w-9 items-center justify-center rounded-sm hover:bg-bone lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <MenuIcon className="h-5 w-5" />
          </button>
          <button
            type="button"
            className="hidden h-9 w-9 items-center justify-center rounded-sm hover:bg-bone lg:flex"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
          </button>

          {user.organizationName && (
            <span className="hidden truncate text-sm font-semibold text-muted sm:inline">{user.organizationName}</span>
          )}

          <div className="ml-auto flex items-center gap-2">
            <Dropdown menu={{ items: notificationMenu, onClick: onNotificationClick }} trigger={["click"]} placement="bottomRight">
              <button type="button" className="flex h-9 w-9 items-center justify-center rounded-sm hover:bg-bone" aria-label={`Notifications, ${unread} unread`}>
                <Badge count={unread} size="small" color="#c9a24a">
                  <Bell className="h-5 w-5" />
                </Badge>
              </button>
            </Dropdown>
            <Dropdown menu={{ items: userMenu, onClick: onUserMenuClick }} trigger={["click"]} placement="bottomRight">
              <button type="button" className="flex items-center gap-2 rounded-sm px-2 py-1 hover:bg-bone" aria-label="Account menu">
                <Avatar size={32} style={{ background: "#c9a24a", color: "#16181c", fontWeight: 700 }}>
                  {user.avatarInitials}
                </Avatar>
                <span className="hidden text-left leading-tight md:block">
                  <span className="block text-sm font-semibold">{user.name}</span>
                  <span className="block text-[11px] text-muted">{roleLabels[user.role]}</span>
                </span>
              </button>
            </Dropdown>
          </div>
        </Header>
        <Content className="min-w-0 p-4 sm:p-6 lg:p-8">
          <Suspense fallback={null}>
            <DeniedNotice />
          </Suspense>
          {children}
        </Content>
      </Layout>
    </Layout>
  );
}
