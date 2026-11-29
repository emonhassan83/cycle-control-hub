import {
  BadgeDollarSign,
  BarChart3,
  Bike,
  Boxes,
  Building2,
  CalendarDays,
  CarFront,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  FileClock,
  Gauge,
  Heart,
  History,
  KeyRound,
  LayoutDashboard,
  ListChecks,
  type LucideIcon,
  MapPin,
  Package,
  Percent,
  ReceiptText,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Tags,
  Truck,
  UserCircle,
  Users,
  Wallet,
  Warehouse,
  Wrench,
} from "lucide-react";
import type { Role } from "@/types";

export interface PortalNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export interface PortalNavGroup {
  title?: string;
  items: PortalNavItem[];
}

export interface PortalConfig {
  role: Role;
  label: string;
  base: string;
  nav: PortalNavGroup[];
}

/**
 * Single source of truth for portal navigation (same idea as the legacy
 * routes/sidebar generator): add a page here and it appears in the sidebar.
 * The backend still enforces permissions on every API call.
 */
export const portals: Record<Role, PortalConfig> = {
  super_admin: {
    role: "super_admin",
    label: "Super Admin",
    base: "/admin",
    nav: [
      { items: [{ label: "Overview", href: "/admin", icon: LayoutDashboard }] },
      {
        title: "Platform",
        items: [
          { label: "Businesses", href: "/admin/businesses", icon: Building2 },
          { label: "Users", href: "/admin/users", icon: Users },
          { label: "Catalog", href: "/admin/catalog", icon: Tags },
          { label: "Reviews", href: "/admin/reviews", icon: Star },
        ],
      },
      {
        title: "Revenue",
        items: [
          { label: "Subscriptions", href: "/admin/subscriptions", icon: BadgeDollarSign },
          { label: "Commissions", href: "/admin/commissions", icon: Percent },
          { label: "Payments & payouts", href: "/admin/payments", icon: Wallet },
          { label: "Reports", href: "/admin/reports", icon: BarChart3 },
        ],
      },
      {
        title: "System",
        items: [
          { label: "Audit log", href: "/admin/audit-log", icon: FileClock },
          { label: "Settings", href: "/admin/settings", icon: Settings },
        ],
      },
    ],
  },
  business_owner: {
    role: "business_owner",
    label: "Business",
    base: "/business",
    nav: [
      { items: [{ label: "Dashboard", href: "/business", icon: LayoutDashboard }] },
      {
        title: "Rentals",
        items: [
          { label: "Bookings", href: "/business/rentals", icon: KeyRound },
          { label: "Availability calendar", href: "/business/rentals/calendar", icon: CalendarDays },
          { label: "Rates & rules", href: "/business/rentals/rates", icon: Tags },
        ],
      },
      {
        title: "Inventory",
        items: [
          { label: "Fleet", href: "/business/fleet", icon: Bike },
          { label: "Sales listings", href: "/business/listings", icon: Store },
          { label: "Parts & stock", href: "/business/stock", icon: Boxes },
          { label: "Suppliers & POs", href: "/business/suppliers", icon: Truck },
        ],
      },
      {
        title: "Operations",
        items: [
          { label: "Orders", href: "/business/orders", icon: ShoppingBag },
          { label: "Maintenance", href: "/business/maintenance", icon: Wrench },
          { label: "Branches", href: "/business/branches", icon: MapPin },
          { label: "Team", href: "/business/team", icon: Users },
        ],
      },
      {
        title: "Business",
        items: [
          { label: "Finance", href: "/business/finance", icon: Wallet },
          { label: "Analytics", href: "/business/analytics", icon: BarChart3 },
          { label: "Subscription", href: "/business/subscription", icon: CreditCard },
          { label: "Settings", href: "/business/settings", icon: Settings },
        ],
      },
    ],
  },
  staff: {
    role: "staff",
    label: "Operations",
    base: "/staff",
    nav: [
      { items: [{ label: "Today", href: "/staff", icon: Gauge }] },
      {
        title: "Rentals",
        items: [
          { label: "Bookings", href: "/staff/bookings", icon: KeyRound },
          { label: "Handover & returns", href: "/staff/handover", icon: ClipboardCheck },
        ],
      },
      {
        title: "Store",
        items: [
          { label: "Orders & fulfilment", href: "/staff/orders", icon: Package },
          { label: "Inventory", href: "/staff/inventory", icon: Warehouse },
          { label: "Customers", href: "/staff/customers", icon: Users },
          { label: "Tasks", href: "/staff/tasks", icon: ListChecks },
        ],
      },
    ],
  },
  mechanic: {
    role: "mechanic",
    label: "Service",
    base: "/mechanic",
    nav: [
      {
        items: [
          { label: "My jobs", href: "/mechanic", icon: Wrench },
          { label: "Schedule", href: "/mechanic/schedule", icon: CalendarDays },
          { label: "Service history", href: "/mechanic/history", icon: History },
          { label: "Parts requests", href: "/mechanic/parts", icon: ClipboardList },
        ],
      },
    ],
  },
  customer: {
    role: "customer",
    label: "My account",
    base: "/account",
    nav: [
      { items: [{ label: "Overview", href: "/account", icon: LayoutDashboard }] },
      {
        title: "Riding",
        items: [
          { label: "My rentals", href: "/account/rentals", icon: KeyRound },
          { label: "My Garage", href: "/account/garage", icon: CarFront },
          { label: "Service", href: "/account/service", icon: Wrench },
        ],
      },
      {
        title: "Shopping",
        items: [
          { label: "Orders", href: "/account/orders", icon: ShoppingBag },
          { label: "Wishlist", href: "/account/wishlist", icon: Heart },
        ],
      },
      {
        title: "Account",
        items: [
          { label: "Membership", href: "/account/membership", icon: ShieldCheck },
          { label: "Billing & invoices", href: "/account/billing", icon: ReceiptText },
          { label: "Company profile", href: "/account/company", icon: Building2 },
          { label: "Profile & security", href: "/account/profile", icon: UserCircle },
        ],
      },
    ],
  },
};

export const roleLabels: Record<Role, string> = {
  super_admin: "Super Admin",
  business_owner: "Business Owner",
  staff: "Staff / Operations",
  mechanic: "Mechanic",
  customer: "Customer",
};
