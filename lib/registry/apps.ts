// The public app registry: every product the website names, by category, with
// an honest status. This is the single source for the homepage Intelligence
// Field, the ecosystem preview and /integrations.
//
// Status, checked against vantro-flow-backend on 2026-12-04:
//   live     Works end to end in the deployed product today
//            (lib/connectors/registry.js on main, availability 'available').
//   early    Connector code is written and read-only, but it is off by default
//            (feature flag plus developer-app credentials) or still in review,
//            and it has not been run against a real customer account. Offered
//            to pilots on request; never shown as if it were generally available.
//   soon     Not built. Listed so visitors can see the direction. Where an
//            export works today, `today` says so.
// Update this file and the backend registry together.

import { BRAND_ICONS, type BrandIcon } from "./brandIcons";

export type AppStatus = "live" | "early" | "soon";

export type App = {
  id: string;
  name: string;
  /** Who makes it, shown under the name where it helps. */
  maker?: string;
  status: AppStatus;
  /** How Starlane connects, or would connect. */
  via: string;
  /** What Starlane does with it: the access it has. */
  access?: string;
  /** What works today when the direct connector does not. */
  today?: string;
  /** simple-icons slug, when a mark is available under its licence. */
  icon?: string;
};

export type AppCategory = { id: string; name: string; about: string; apps: App[] };

export const STATUS_LABEL: Record<AppStatus, string> = {
  live: "Available",
  early: "Early access",
  soon: "Coming soon",
};

export const STATUS_NOTE: Record<AppStatus, string> = {
  live: "Works in the product today.",
  early: "Built and read-only. Off by default and not yet proven on a customer account; offered to pilots on request.",
  soon: "Not built yet. Listed to show direction, never as a working connection.",
};

export const CATEGORIES: AppCategory[] = [
  {
    id: "communication", name: "Communication", about: "Mail, chat and meetings, where requests and promises are made.",
    apps: [
      { id: "gmail", name: "Gmail", maker: "Google", status: "live", via: "Google sign-in", access: "Reads the inbox; sends nothing", icon: "gmail" },
      { id: "slack", name: "Slack", status: "live", via: "Incoming webhook", access: "Posts to one channel you choose; reads nothing" },
      { id: "whatsapp", name: "WhatsApp Business", maker: "Meta", status: "early", via: "WhatsApp Cloud API", access: "Receives customer messages; sends nothing", icon: "whatsapp" },
      { id: "outlook", name: "Outlook", maker: "Microsoft", status: "soon", via: "Microsoft Graph" },
      { id: "teams", name: "Microsoft Teams", maker: "Microsoft", status: "soon", via: "Microsoft Graph" },
      { id: "zoom", name: "Zoom", status: "soon", via: "Zoom API", icon: "zoom" },
      { id: "webex", name: "Webex", maker: "Cisco", status: "soon", via: "Webex API", icon: "webex" },
    ],
  },
  {
    id: "knowledge", name: "Knowledge", about: "Documents, sheets and wikis that hold how the organization works.",
    apps: [
      { id: "google-sheets", name: "Google Sheets", maker: "Google", status: "live", via: "Shared sheet link", access: "Reads one sheet you share", icon: "googlesheets" },
      { id: "google-drive", name: "Google Drive", maker: "Google", status: "soon", via: "Drive API", icon: "googledrive" },
      { id: "google-docs", name: "Google Docs", maker: "Google", status: "soon", via: "Docs API", icon: "googledocs" },
      { id: "sharepoint", name: "SharePoint", maker: "Microsoft", status: "soon", via: "Microsoft Graph" },
      { id: "onedrive", name: "OneDrive", maker: "Microsoft", status: "soon", via: "Microsoft Graph" },
      { id: "notion", name: "Notion", status: "soon", via: "Notion API", icon: "notion" },
      { id: "confluence", name: "Confluence", maker: "Atlassian", status: "soon", via: "Confluence REST API", icon: "confluence" },
      { id: "dropbox", name: "Dropbox", status: "soon", via: "Dropbox API", icon: "dropbox" },
      { id: "box", name: "Box", status: "soon", via: "Box API", icon: "box" },
    ],
  },
  {
    id: "enterprise", name: "Enterprise and CRM", about: "Systems of record for customers, people, services and operations.",
    apps: [
      { id: "salesforce", name: "Salesforce", status: "early", via: "Salesforce sign-in (OAuth)", access: "Reads accounts and contacts" },
      { id: "hubspot", name: "HubSpot", status: "early", via: "Private app token, two read scopes", access: "Reads companies and contacts", icon: "hubspot" },
      { id: "pipedrive", name: "Pipedrive", status: "early", via: "Your API token", access: "Reads organizations and people" },
      { id: "zoho-crm", name: "Zoho CRM", maker: "Zoho", status: "early", via: "Zoho sign-in (OAuth)", access: "Reads accounts and contacts", icon: "zoho" },
      { id: "sap", name: "SAP", status: "soon", via: "SAP APIs", icon: "sap" },
      { id: "oracle", name: "Oracle", status: "soon", via: "Oracle Cloud APIs" },
      { id: "netsuite", name: "NetSuite", maker: "Oracle", status: "soon", via: "SuiteTalk REST" },
      { id: "dynamics", name: "Microsoft Dynamics 365", maker: "Microsoft", status: "soon", via: "Dataverse Web API" },
      { id: "servicenow", name: "ServiceNow", status: "soon", via: "ServiceNow REST API" },
      { id: "workday", name: "Workday", status: "soon", via: "Workday REST API" },
    ],
  },
  {
    id: "finance", name: "Finance", about: "Ledgers, invoices, payments and bank movements. Where Starlane started.",
    apps: [
      { id: "tally", name: "TallyPrime", maker: "Tally Solutions", status: "live", via: "Local read-only bridge on Windows", access: "Reads ledgers, invoices and stock" },
      { id: "bank-files", name: "Bank statements", status: "live", via: "CSV or XLSX file", access: "Reads movements you upload" },
      { id: "stripe", name: "Stripe", status: "early", via: "Restricted read-only API key", access: "Reads invoices and customers", icon: "stripe" },
      { id: "quickbooks", name: "QuickBooks Online", maker: "Intuit", status: "early", via: "Intuit sign-in (OAuth)", access: "Reads invoices, payments and customers", today: "QuickBooks exports import today", icon: "quickbooks" },
      { id: "zoho-books", name: "Zoho Books", maker: "Zoho", status: "early", via: "Zoho sign-in (OAuth)", access: "Reads invoices and customers", today: "Zoho Books exports import today", icon: "zoho" },
      { id: "razorpay", name: "Razorpay", status: "early", via: "Your API key", access: "Reads invoices and payment links", icon: "razorpay" },
      { id: "xero", name: "Xero", status: "soon", via: "Xero API", today: "Xero exports import today", icon: "xero" },
      { id: "sage", name: "Sage", status: "soon", via: "Sage APIs", icon: "sage" },
      { id: "busy", name: "Busy", maker: "Busy Infotech", status: "soon", via: "Export or local bridge", today: "CSV or Excel exports import today" },
    ],
  },
  {
    id: "commerce", name: "Commerce and payments", about: "Orders, customers and money collected online.",
    apps: [
      { id: "shopify", name: "Shopify", status: "soon", via: "Shopify Admin API", icon: "shopify" },
      { id: "woocommerce", name: "WooCommerce", status: "soon", via: "WooCommerce REST API", icon: "woocommerce" },
      { id: "paypal", name: "PayPal", status: "soon", via: "PayPal REST API", icon: "paypal" },
      { id: "square", name: "Square", status: "soon", via: "Square API", icon: "square" },
      { id: "amazon-seller", name: "Amazon Seller Central", maker: "Amazon", status: "soon", via: "Selling Partner API" },
    ],
  },
  {
    id: "engineering", name: "Engineering", about: "Where products are planned, built, shipped and watched.",
    apps: [
      { id: "github", name: "GitHub", status: "soon", via: "GitHub App", icon: "github" },
      { id: "gitlab", name: "GitLab", status: "soon", via: "GitLab API", icon: "gitlab" },
      { id: "jira", name: "Jira", maker: "Atlassian", status: "soon", via: "Jira REST API", icon: "jira" },
      { id: "linear", name: "Linear", status: "soon", via: "Linear API", icon: "linear" },
      { id: "figma", name: "Figma", status: "soon", via: "Figma REST API", icon: "figma" },
      { id: "azure-devops", name: "Azure DevOps", maker: "Microsoft", status: "soon", via: "Azure DevOps REST API" },
      { id: "sentry", name: "Sentry", status: "soon", via: "Sentry API", icon: "sentry" },
      { id: "datadog", name: "Datadog", status: "soon", via: "Datadog API", icon: "datadog" },
    ],
  },
  {
    id: "infrastructure", name: "Infrastructure", about: "Cloud accounts and platforms the organization runs on.",
    apps: [
      { id: "aws", name: "AWS", maker: "Amazon", status: "soon", via: "IAM role, read-only" },
      { id: "azure", name: "Microsoft Azure", maker: "Microsoft", status: "soon", via: "Service principal, read-only" },
      { id: "gcp", name: "Google Cloud", maker: "Google", status: "soon", via: "Service account, read-only", icon: "googlecloud" },
      { id: "kubernetes", name: "Kubernetes", status: "soon", via: "Read-only service account", icon: "kubernetes" },
      { id: "vercel", name: "Vercel", status: "soon", via: "Vercel REST API", icon: "vercel" },
      { id: "cloudflare", name: "Cloudflare", status: "soon", via: "Cloudflare API", icon: "cloudflare" },
    ],
  },
  {
    id: "data", name: "Data", about: "Warehouses and databases that hold the rest of the record.",
    apps: [
      { id: "postgresql", name: "PostgreSQL", status: "soon", via: "Read-only database user", icon: "postgresql" },
      { id: "mysql", name: "MySQL", maker: "Oracle", status: "soon", via: "Read-only database user", icon: "mysql" },
      { id: "sqlserver", name: "SQL Server", maker: "Microsoft", status: "soon", via: "Read-only database user" },
      { id: "mongodb", name: "MongoDB", status: "soon", via: "Read-only database user", icon: "mongodb" },
      { id: "snowflake", name: "Snowflake", status: "soon", via: "Read-only role", icon: "snowflake" },
      { id: "databricks", name: "Databricks", status: "soon", via: "SQL warehouse, read-only", icon: "databricks" },
      { id: "bigquery", name: "BigQuery", maker: "Google", status: "soon", via: "Service account, read-only", icon: "googlebigquery" },
    ],
  },
  {
    id: "open", name: "Open connections", about: "For anything not listed: bring the data in yourself, today.",
    apps: [
      { id: "files", name: "CSV and Excel", status: "live", via: "File import", access: "Reads the file you upload" },
      { id: "webhook", name: "Incoming webhook", status: "live", via: "A private address any tool can post to", access: "Receives what you send" },
      { id: "rest", name: "Any REST API", status: "live", via: "Your endpoint and key, polled", access: "Reads the endpoint you give it" },
    ],
  },
];

export const ALL_APPS: App[] = CATEGORIES.flatMap((c) => c.apps);

export function iconFor(app: App): BrandIcon | null {
  return app.icon ? BRAND_ICONS[app.icon] ?? null : null;
}

export function countBy(status: AppStatus): number {
  return ALL_APPS.filter((a) => a.status === status).length;
}

/** The apps the hero shows: only ones that are available or in early access,
 *  so the opening image never implies a connection that does not exist. */
export const FIELD_APP_IDS = [
  "gmail", "google-sheets", "stripe", "hubspot", "slack", "quickbooks",
  "salesforce", "zoho-books", "whatsapp", "tally", "razorpay", "pipedrive",
] as const;

export const FIELD_APPS: App[] = FIELD_APP_IDS.map((id) => {
  const a = ALL_APPS.find((x) => x.id === id);
  if (!a) throw new Error(`Unknown field app ${id}`);
  return a;
});
