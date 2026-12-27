import type React from "react";
import {
  IconBridge, IconWatch, IconMissions, IconLibrary, IconHistory,
  IconDiscover, IconPrepared, IconSimulate, IconMemory, IconSources, IconAgents, IconControl, IconDecision, IconChart, IconBank, IconBill, IconBell,
} from "@/components/v32/icons";

export interface PrimaryNavItem {
  href: string;
  label: string;
  icon: (p: { size?: number; className?: string; style?: React.CSSProperties }) => React.ReactElement;
}

// The rail follows the product view on the public site: a short top group
// (New question sits above it and is Home), then Apps, Recents and Spaces,
// with everything else under More. Routes are unchanged; only where they sit.
export const V32_NAV_ITEMS: PrimaryNavItem[] = [
  { href: "/agents",  label: "Agents",         icon: IconAgents },
  { href: "/library", label: "Vault",          icon: IconLibrary },
  { href: "/command", label: "Command Center", icon: IconChart },
];

// The working apps, like the site's "Collections Intelligence".
export const V32_APPS_NAV_ITEMS: PrimaryNavItem[] = [
  { href: "/review",    label: "Receivables Review", icon: IconChart },
  { href: "/decisions", label: "Decisions", icon: IconDecision },
  { href: "/prepared",  label: "Approvals", icon: IconPrepared },
  { href: "/watch",     label: "Monitors",  icon: IconWatch },
  { href: "/reconcile", label: "Bank matching", icon: IconBank },
  { href: "/payables",  label: "Supplier run",  icon: IconBill },
];

// Shown first under Apps, only where the server has the model inventory
// switched on (lib/modelInventory.ts, useModelInventoryOn).
export const MODELS_NAV_ITEM: PrimaryNavItem = { href: "/models", label: "Model inventory", icon: IconMemory };

// The sections of the model inventory: tabs on its pages, and the whole rail
// with the short menu (lib/modelInventory.ts, useShortMenu).
export const MODEL_SECTIONS: PrimaryNavItem[] = [
  { href: "/models",             label: "Inventory",         icon: IconMemory },
  { href: "/models/waiting",     label: "Waiting for me",    icon: IconBell },
  { href: "/models/points",      label: "RBI check",         icon: IconDecision },
  { href: "/models/switch-off",  label: "Switch-off plan",   icon: IconControl },
  { href: "/models/reviews",     label: "Reviews",           icon: IconWatch },
  { href: "/models/vendors",     label: "Vendors",           icon: IconSources },
  { href: "/models/full-review", label: "Full review",       icon: IconPrepared },
  { href: "/models/team",        label: "Team and security", icon: IconAgents },
  { href: "/models/settings",    label: "Settings",          icon: IconControl },
  { href: "/models/licence",     label: "Licence and support", icon: IconBill },
];

// The three views of the RBI check, under one name in the menu.
export const RBI_SECTIONS = [
  { href: "/models/points",    label: "Each model" },
  { href: "/models/gaps",      label: "Whole company" },
  { href: "/models/readiness", label: "Quick check" },
];
// The plan and the timed drills that prove it.
export const SWITCH_SECTIONS = [
  { href: "/models/switch-off", label: "Plan" },
  { href: "/models/drills",     label: "Drills" },
];
/** Menu entries that hold more than one page. The first page stands for all of them. */
export const MODEL_VIEWS = [{ name: "RBI check", pages: RBI_SECTIONS }, { name: "Switch-off", pages: SWITCH_SECTIONS }];
/** The menu entry that a page belongs to. */
export const modelSection = (path: string) => MODEL_VIEWS.find((v) => v.pages.some((s) => s.href === path))?.pages[0].href || path;

// Under Spaces, after the business itself.
export const V32_SECONDARY_NAV_ITEMS: PrimaryNavItem[] = [
  { href: "/sources", label: "Data sources", icon: IconSources },
];

export const HISTORY_NAV_ITEM: PrimaryNavItem = { href: "/scan/history", label: "View history", icon: IconHistory };
export const HOME_NAV_ITEM: PrimaryNavItem = { href: "/bridge", label: "Home", icon: IconBridge };

// The rest of the workspace, first in the "All tools" flyout.
export const V32_WORKSPACE_NAV_ITEMS: PrimaryNavItem[] = [
  { href: "/missions",  label: "Tasks",     icon: IconMissions },
  { href: "/workflows", label: "Workflows", icon: IconAgents },
  { href: "/simulate",  label: "Scenarios", icon: IconSimulate },
  { href: "/discover",  label: "Discover",  icon: IconDiscover },
  { href: "/memory",    label: "Memory",    icon: IconMemory },
  { href: "/control",   label: "Controls",  icon: IconControl },
];
