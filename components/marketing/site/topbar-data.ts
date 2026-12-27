// Content for the public top bar. Every link points at a real page or a real
// section id on it. The menus lead with model risk for NBFCs; the
// earlier finance pages still open at their own addresses.

export type MenuLink = { href: string; label: string };
export type Menu = {
  id: string;
  label: string;
  cols: Array<{ h: string; links: MenuLink[] }>;
  featured: { href: string; title: string; blurb: string; pairs: Array<[string, string]> };
};

export const PLAIN: MenuLink[] = [
  { href: "/readiness-pack", label: "Readiness Pack" },
  { href: "/pricing", label: "Pricing" },
  { href: "/security", label: "Security" },
];

export const LOGIN: Array<[string, string, string]> = [
  ["/login", "Halvor", "Sign in to your business"],
  ["/download", "Desktop bridge", "Connect TallyPrime on Windows"],
];

const l = (href: string, label: string): MenuLink => ({ href, label });

export const MENUS: Menu[] = [
  {
    id: "platform",
    label: "Platform",
    cols: [
      { h: "Overview", links: [l("/platform", "Platform overview"), l("/#features", "Every feature"), l("/#how", "How it works")] },
      { h: "Parts", links: [l("/solutions/nbfc#inventory", "Model inventory"), l("/solutions/nbfc#tier", "Risk tiers"), l("/solutions/nbfc#gaps", "RBI gap tracker"), l("/solutions/nbfc#board", "Board report"), l("/#offline", "Runs offline")] },
    ],
    featured: {
      href: "/solutions/nbfc",
      title: "Every Model on One List",
      blurb: "Launching soon. Shown here on an example lender with 14 entries.",
      pairs: [["Loan scorecard", "High"], ["Help chatbot", "High"], ["Call priority", "Medium"], ["Cash forecast", "Low"]],
    },
  },
  {
    id: "solutions",
    label: "Solutions",
    cols: [
      { h: "Who it is for", links: [l("/solutions/nbfc", "Halvor for NBFCs"), l("/solutions#roles", "Each role")] },
      { h: "What it covers", links: [l("/solutions#guidance", "The RBI guidance"), l("/solutions#kinds", "Kinds of model")] },
    ],
    featured: {
      href: "/solutions#guidance",
      title: "The RBI Guidance of 3 December 2026",
      blurb: "It covers NBFCs in every layer. Halvor turns it into 35 pieces of work, each with its paragraph number.",
      pairs: [["Paragraph 17, 19", "Risk tiers"], ["Paragraph 20 to 22", "Inventory"], ["Paragraph 30", "Validation"], ["Paragraph 43 to 47", "Vendor models"]],
    },
  },
  {
    id: "resources",
    label: "Resources",
    cols: [
      { h: "Learn", links: [l("/#faq", "Questions risk teams ask"), l("/pricing#faq", "Pricing questions")] },
      { h: "Trust", links: [l("/security#controls", "Controls"), l("/security#claims", "What we do not claim"), l("/security#disclosure", "Report a vulnerability")] },
    ],
    featured: {
      href: "/security#claims",
      title: "What We Do Not Claim",
      blurb: "No certifications, and no promise that software makes you compliant.",
      pairs: [["SOC 2", "Not held"], ["ISO 27001", "Not held"], ["Single sign-on", "Coming"], ["Your judgement", "Needed"]],
    },
  },
  {
    id: "company",
    label: "Company",
    cols: [
      { h: "Company", links: [l("/company", "About Fortheon"), l("/readiness-pack", "Readiness pack"), l("/pricing", "Pricing"), l("/access", "Request a Demo")] },
      { h: "Legal", links: [l("/terms", "Terms"), l("/privacy", "Privacy"), l("/security", "Security")] },
    ],
    featured: {
      href: "/company",
      title: "Why We Built Halvor",
      blurb: "Lenders run on models that sit in spreadsheets, with vendors and in people’s heads. Someone has to answer for each one.",
      pairs: [["Which models", "Listed"], ["How risky", "Decided"], ["What is left", "Tracked"], ["The Board", "Told"]],
    },
  },
];
