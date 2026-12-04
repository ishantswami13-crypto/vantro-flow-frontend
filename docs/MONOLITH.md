# Project Monolith: public site identity, audit and rules

Status: first pass, on a draft PR. Homepage and `/integrations` are on the new identity; every other public page still uses the earlier shell (`components/marketing/hx/Shell.tsx`).

## 1. Audit of the live site (4 December 2026)

The production site (vantro-flow-frontend.vercel.app) serves `main` at #94. Screenshots at 1440, 834 and 390 px are in the project files under `monolith/audit/`.

| Area | Finding |
|---|---|
| Positioning | "Run Finance on Agents That Show Their Work". Finance teams and owners only. Strong evidence discipline (fact / calculation / assumption / estimate, read-only, approvals), but no story beyond finance. |
| Navigation | Six mega-menus, two of which (Platform, Solutions) duplicate each other's anchors. Solutions lists eleven finance and SME verticals. |
| Hero | Headline plus a static dashboard screenshot. Strong product proof, weak brand moment. |
| Typography | Newsreader serif display, Hanken Grotesk UI. Title Case headings everywhere. Close to the Harvey reference the previous restyle followed. |
| Colour | Off-white and near-black with painted grain textures. No signal colour; status is carried by words only. |
| Motion | Reveal-on-scroll, a growing film frame, a launch film (62 s). Reduced motion honoured. |
| Product demos | Command Center mock, Introducing film, agent run view, decision and memory mocks. Useful and kept: the film moves to "Proven first in finance". |
| Integrations | No logos. Status labels Live / Planned / Custom, but the data (`integrationsData.ts`) is behind the backend: CRM, Stripe and WhatsApp show as Planned although their connectors are now built. |
| Security messaging | Honest and specific, including a "what we do not claim" section. Kept and linked. |
| Conversion | One CTA ("Request a Demo") repeated; no secondary path for evaluators who want to explore first. |
| SEO | One H1, canonical, JSON-LD (Organization, WebSite, SoftwareApplication), sitemap and robots. Description is finance-only. |
| Accessibility | Skip link, landmarks, alt text present, no unnamed controls. The cookie dialog covers the hero on first visit (site-wide; not changed here). |
| Performance | Fast: DOMContentLoaded about 0.4 s on the live site, CLS 0. |
| Responsive | No horizontal scroll at 390, 834 or 1440 px. |

## 2. Positioning

- Company line: The intelligence platform for the enterprise.
- Hero: "Intelligence, built into the enterprise." Supporting copy adapted to what exists: connect, understand, put agents and workflows to work, a person approves every action.
- Primary CTA "Request a demo" (`/access`); secondary "Explore the platform" (`/platform`).
- Finance stays as the proof: "Proven first in finance" with the existing film.
- Every capability carries a state: **Available** (in the deployed product), **Early access** (built, read-only, off by default, not proven on a customer account), **In development / In pilot development** (being built or in review), **Coming soon** (not built).

## 3. Identity

| Token | Value | Use |
|---|---|---|
| Porcelain | `#F4F1EB`, `#ECE7DF` | Page, alternate bands |
| Graphite | `#151619`, `#1E1F23` | Ink, dark bands, footer |
| Brushed metal | `#9C978E → #E4DFD6 → #8F8A81` | Orbit rings, large numerals |
| Signal (brass) | `#B8925A` | The only accent: indices, data pulses, the core's seam |
| Status | live `#2F6B4F`, early `#8A6420`, soon/dev = mute with dashed dot | Status pills only |
| Display | Hanken Grotesk 300/400, tracking −0.03 to −0.05 em, sentence case | Headlines |
| Labels | IBM Plex Mono 400, 12 px, uppercase, +0.06 em | Indices, eyebrows, pills |

Principles taken from leading infrastructure sites (not their layouts or assets): one idea per section, sentence-case precision type, restrained colour with a single signal, real product evidence over decoration, motion that explains a state change.

## 4. The Intelligence Field (hero)

- Original object: a graphite ceramic monolith with a brass seam inside two brushed-metal orbits.
- Twelve tiles, only apps that are Available or Early access (`FIELD_APP_IDS`), so the opening image never implies a connection that does not exist.
- Scroll drives 0 → 1: scattered and turned away (Disconnected) → pathways appear (Connected) → two concentric orbits facing the visitor with inbound brass pulses (Understood). Tiles always turn to face the camera; they never spin.
- Pointer parallax on the camera, eased.
- Fallbacks: phones and tablets (< 960 px) get a server-rendered SVG of the end state and never download three.js; `prefers-reduced-motion` renders one still 3D frame; no WebGL keeps the SVG. The loop stops off screen and in hidden tabs. DPR capped at 1.75.
- Cost: three.js is a lazy chunk of about 140 KB gzipped, desktop only. Homepage first-load JS is 109 KB (was 117 KB).

## 5. App registry

`lib/registry/apps.ts` is the single source for the hero, the homepage preview and `/integrations`. Statuses were checked against `vantro-flow-backend` on 4 December 2026:

- Available (main, `availability: 'available'`): Gmail, Slack (posts via incoming webhook), Google Sheets, TallyPrime (local bridge), bank statement files, CSV and Excel, incoming webhook, any REST API.
- Early access: Zoho Books, QuickBooks Online, Razorpay, WhatsApp Business (on main behind flags), and Stripe, HubSpot, Pipedrive, Salesforce, Zoho CRM (backend PR #101, not merged). None has been run against a real customer account.
- Coming soon: everything else in the brief's categories.

Update the registry and the backend together.

## 6. Logos

- Marks come from simple-icons 16.39.0 (SVG data CC0-1.0), copied for the 43 slugs used by `scripts/gen-brand-icons.mjs` into `lib/registry/brandIcons.ts`. They are drawn unaltered, in the single brand colour simple-icons records.
- Vendors without a mark in simple-icons (Microsoft products, Slack, Salesforce, Oracle, NetSuite, ServiceNow, Workday, AWS, Pipedrive, TallyPrime, Busy, Amazon, SQL Server) are shown as a typeset name or two-letter monogram, never a redrawn logo. Several of these vendors asked simple-icons to remove their marks, so use their official kits only after reading their terms.
- The footer and `/integrations` say marks belong to their owners and do not imply partnership or endorsement.
- Before production, check each vendor's guidelines. Ones that need a closer look: Google (Gmail, Sheets, Drive, Docs, Cloud, BigQuery: Google's brand terms restrict use of its marks without permission), Meta (WhatsApp), Intuit (QuickBooks), Zoho, Stripe, HubSpot, Atlassian (Jira, Confluence), Oracle (MySQL). Guideline links are stored per icon in `brandIcons.ts` where simple-icons records one.

## 7. Not done yet

- Other public pages (platform, solutions, security, company, pricing, access) still use the earlier shell and should move to `MonolithShell`.
- The cookie dialog still covers the hero on a first visit.
- OG images for `/` and `/integrations` still show the earlier identity.
