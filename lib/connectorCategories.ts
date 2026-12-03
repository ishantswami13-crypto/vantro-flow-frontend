// Catalog categories (backend lib/connectors/registry.js CATEGORIES), in the
// order a business owner thinks about their systems. Shared by the Sources
// catalog and the access application so no app is ever left out of a group.

export const CONNECTOR_CATEGORIES: { key: string; label: string }[] = [
  { key: "accounting", label: "Accounting" },
  { key: "erp", label: "ERP" },
  { key: "banking", label: "Banks" },
  { key: "payments", label: "Payments" },
  { key: "crm", label: "CRM" },
  { key: "ecommerce", label: "E-commerce" },
  { key: "inventory", label: "Inventory" },
  { key: "spreadsheets", label: "Spreadsheets and files" },
  { key: "email", label: "Email" },
  { key: "messaging", label: "Chat and messaging" },
  { key: "communication", label: "Phone and video" },
  { key: "calendar", label: "Calendar" },
  { key: "storage", label: "File storage" },
  { key: "productivity", label: "Docs and storage" },
  { key: "project_management", label: "Projects and time" },
  { key: "marketing", label: "Marketing" },
  { key: "analytics", label: "Analytics and BI" },
  { key: "support", label: "Support" },
  { key: "hr_payroll", label: "HR and payroll" },
  { key: "expenses", label: "Expenses" },
  { key: "procurement", label: "Procurement" },
  { key: "tax", label: "Tax" },
  { key: "esignature", label: "E-signature" },
  { key: "logistics", label: "Logistics" },
  { key: "industry", label: "Industry software" },
  { key: "developer", label: "Developer" },
  { key: "it_security", label: "IT and sign-in" },
  { key: "automation", label: "Automation" },
  { key: "custom", label: "Any other software" },
  { key: "external_signals", label: "External signals" },
];

export const categoryLabel = (key: string) =>
  CONNECTOR_CATEGORIES.find((c) => c.key === key)?.label || key.replace(/_/g, " ").replace(/^./, (x) => x.toUpperCase());
