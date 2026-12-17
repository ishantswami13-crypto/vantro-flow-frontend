// Which product names on the public site have a brand mark we can show.
// Marks come from simple-icons (lib/registry/brandIcons.ts, CC0 SVG data);
// each is a trademark of its owner and is shown only to say which products
// Northmore reads from today or plans to (status on /integrations). Products
// with no entry here (Microsoft, Slack, Salesforce, TallyPrime and others whose
// marks simple-icons does not carry) are shown by name, never a redrawn logo.

import { BRAND_ICONS, type BrandIcon } from "./brandIcons";

const BY_NAME: Record<string, string> = {
  "Gmail": "gmail",
  "Google Sheets": "googlesheets",
  "Google Sheets, live sync": "googlesheets",
  "Google Drive": "googledrive",
  "WhatsApp Business": "whatsapp",
  "WhatsApp": "whatsapp",
  "QuickBooks Online": "quickbooks",
  "QuickBooks": "quickbooks",
  "Xero": "xero",
  "Zoho Books": "zoho",
  "Zoho CRM": "zoho",
  "Sage": "sage",
  "SAP Business One": "sap",
  "SAP": "sap",
  "Odoo": "odoo",
  "HubSpot": "hubspot",
  "Airtable": "airtable",
  "Shopify": "shopify",
  "WooCommerce": "woocommerce",
  "Stripe": "stripe",
  "PayPal": "paypal",
  "Square": "square",
  "Razorpay": "razorpay",
  "Zendesk": "zendesk",
  "Gusto": "gusto",
  "ADP": "adp",
  "Notion": "notion",
  "PostgreSQL": "postgresql",
};

export function iconForName(name: string): BrandIcon | null {
  const slug = BY_NAME[name];
  return slug ? BRAND_ICONS[slug] ?? null : null;
}

/** Brand marks for the motion pieces, in a fixed order. Only products listed
 *  in the integrations catalogue (live, planned or built-for-pilot). */
export const MOTION_ICONS: Array<{ name: string; icon: BrandIcon }> = [
  "Gmail", "Google Sheets", "Stripe", "QuickBooks Online", "Xero", "Zoho Books", "Razorpay", "WhatsApp Business",
  "HubSpot", "Shopify", "SAP Business One", "Sage", "PayPal", "Square", "WooCommerce", "Odoo", "Airtable",
  "Google Drive", "Notion", "Zendesk", "Gusto", "ADP", "PostgreSQL", "Zoho CRM",
].map((name) => ({ name, icon: BRAND_ICONS[BY_NAME[name]] }));
