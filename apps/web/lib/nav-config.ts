import type { Role } from "@/lib/constants";

export interface NavItem {
  label: string;
  href: string;
  icon: string;
  roles?: Role[];
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export const NAV_CONFIG: NavSection[] = [
  {
    title: "Overview",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: "LayoutDashboard" },
      { label: "Alerts", href: "/alerts", icon: "BellDot" },
    ],
  },
  {
    title: "Sales",
    items: [
      { label: "Customers", href: "/customers", icon: "Users", roles: ["ADMIN", "SALES", "ACCOUNTS"] },
      { label: "Inquiries", href: "/inquiries", icon: "MessageSquare", roles: ["ADMIN", "SALES", "PRODUCTION", "ACCOUNTS"] },
      { label: "Quotations", href: "/quotations", icon: "FileText", roles: ["ADMIN", "SALES", "PRODUCTION", "ACCOUNTS"] },
      { label: "Invoices", href: "/invoices", icon: "Receipt", roles: ["ADMIN", "SALES", "ACCOUNTS", "PRODUCTION"] },
      { label: "Payments", href: "/payments", icon: "CreditCard", roles: ["ADMIN", "ACCOUNTS"] },
    ],
  },
  {
    title: "Procurement",
    items: [
      { label: "Suppliers", href: "/suppliers", icon: "Building2", roles: ["ADMIN", "PRODUCTION", "ACCOUNTS"] },
      { label: "Purchase Orders", href: "/purchase-orders", icon: "PackageSearch", roles: ["ADMIN", "PRODUCTION", "ACCOUNTS"] },
    ],
  },
  {
    title: "Production",
    items: [
      { label: "Raw Materials", href: "/raw-materials", icon: "FlaskConical", roles: ["ADMIN", "PRODUCTION"] },
      { label: "Products", href: "/products", icon: "Package", roles: ["ADMIN", "SALES", "PRODUCTION"] },
      { label: "Formulations", href: "/formulations", icon: "Beaker", roles: ["ADMIN", "PRODUCTION"] },
      { label: "Batches", href: "/batches", icon: "Layers", roles: ["ADMIN", "PRODUCTION"] },
      { label: "Equipment", href: "/equipment", icon: "Wrench", roles: ["ADMIN", "PRODUCTION"] },
      { label: "Packaging", href: "/packaging", icon: "Box", roles: ["ADMIN", "PRODUCTION"] },
    ],
  },
  {
    title: "Documents & Reports",
    items: [
      { label: "Documents", href: "/documents", icon: "FolderOpen", roles: ["ADMIN", "SALES", "PRODUCTION", "ACCOUNTS"] },
      { label: "Reports", href: "/reports", icon: "BarChart3", roles: ["ADMIN", "PRODUCTION", "ACCOUNTS"] },
    ],
  },
  {
    title: "Admin",
    items: [
      { label: "Users", href: "/users", icon: "UserCog", roles: ["ADMIN"] },
      { label: "Audit Logs", href: "/audit-logs", icon: "ShieldCheck", roles: ["ADMIN"] },
      { label: "Settings", href: "/settings", icon: "Settings", roles: ["ADMIN"] },
    ],
  },
];
