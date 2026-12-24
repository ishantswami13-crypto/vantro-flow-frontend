import Link from "next/link";
import type { Control, Feat, Stat } from "./Blocks";
import type { Quote } from "./Interactive";
import { BoardMock, GapMock, ModelListMock, TierMock } from "./NbfcMocks";
import { Paint } from "./Shell";
import type { TextureTone } from "@/components/marketing/home2/Texture";

// Shared copy for model risk at NBFCs, the public site's lead. Facts about the
// guidance come from the RBI's text of 3 December 2026, which gives no start
// date: never state one. The product is a draft tested with a made-up lender:
// say so on every page that shows it. No customers or results are named.

export const RBI_URL = "https://www.rbi.org.in/scripts/bs_viewcontent.aspx?Id=5240";

/** What is and is not true of the product today. Keep it near the top. */
export function StatusLine() {
  return (
    <p className="hx-status hx-r">
      <b>Where this stands</b>
      <span>The model inventory is a draft. It has been tested with a made-up lender, not yet with a real one, and every view here shows that lender. <Link href="/access" style={{ textDecoration: "underline", textUnderlineOffset: 3 }}>Ask to see it</Link>.</span>
    </p>
  );
}

/** The kinds of model a lender may run; two sets that swap in place. */
export const MODEL_KINDS = [
  ["Application scorecards", "Credit bureau scores", "Fraud scores", "Loan pricing", "Expected credit loss", "Face match"],
  ["Help chatbots", "Call priority", "Cash forecasts", "Reminder writers", "Vendor models", "Retired models"],
];

export const NBFC_FEATS: Array<Feat & { id: string }> = [
  {
    id: "inventory", title: "List Every Model", tone: "moss", view: <ModelListMock />,
    lead: "Built in-house, bought from a vendor or already retired. Each one gets an entry, with the people who answer for it.",
    points: [
      ["Bring the list you have", "Import it from Excel or CSV, or add models by hand."],
      ["See what is missing", "Halvor names each empty field, such as an owner or a validation date, and never fills it in for you."],
      ["Models and rules, told apart", "Record whether each entry is a model or a fixed rule, and why you decided that."],
    ],
  },
  {
    id: "tier", title: "A Person Decides the Risk Tier", tone: "clay", view: <TierMock />,
    lead: "A scorecard suggests High, Medium or Low. Your risk team approves the tier or changes it.",
    points: [
      ["Eleven questions, in plain words", "They cover materiality, complexity and other factors. The weights and cut-offs are yours to change."],
      ["Who and why", "Every approval or change is saved with a name, a date and a reason."],
      ["History stays", "Past decisions can be added to, not edited."],
    ],
  },
  {
    id: "gaps", title: "Track the RBI Guidance", tone: "slate", view: <GapMock />,
    lead: "The guidance of 3 December 2026 becomes 35 pieces of work, each with its paragraph number.",
    points: [
      ["An owner, a due date and evidence", "Set them for each requirement. The guidance gives no start date, so the dates are yours."],
      ["Linked to your inventory", "The tracker shows what your own list says, such as models with no tier."],
      ["In our words, with the source", "Each requirement is a summary. The paragraph number shows you where to check it in the RBI’s own text."],
    ],
  },
  {
    id: "board", title: "Report to the Board", tone: "umber", view: <BoardMock />,
    lead: "One PDF for the Board committee, built from the same records your team works on.",
    points: [
      ["What the committee should know", "Limits passed, tiers not approved, models never validated and switch-off tests not passed."],
      ["Every high-risk model", "Who owns it, who approved its tier and when it was last validated."],
      ["Gaps shown as gaps", "Missing fields are counted in the report, so it never looks more complete than it is."],
    ],
  },
];

const View = ({ id, tone, seed, children }: { id: string; tone: TextureTone; seed: number; children: React.ReactNode }) => (
  <div className="hx-panel hx-q-art"><Paint id={id} tone={tone} seed={seed} />{children}</div>
);

export const NBFC_PRINCIPLES: Quote[] = [
  { text: "The score suggests a tier. A person decides it, and writes down why.", by: "People decide", role: "Halvor principle 01", href: "/solutions/nbfc#tier", cta: "How tiers work", view: <View id="nq-a" tone="clay" seed={4}><TierMock /></View> },
  { text: "If a field is empty, Halvor says it is empty. It does not guess.", by: "Say what is absent", role: "Halvor principle 02", href: "/solutions/nbfc#inventory", cta: "How the inventory works", view: <View id="nq-b" tone="moss" seed={8}><ModelListMock /></View> },
  { text: "Every requirement carries its paragraph number, so you can check us against the RBI’s text.", by: "Evidence before assertion", role: "Halvor principle 03", href: "/solutions/nbfc#gaps", cta: "How the tracker works", view: <View id="nq-c" tone="slate" seed={12}><GapMock /></View> },
];

export const NBFC_FACTS: Stat[] = [
  ["Requirements in the gap tracker", "35", "Our summary of the RBI guidance of 3 December 2026, each with its paragraph number."],
  ["Questions behind each risk tier", "11", "On materiality, complexity and other factors. The RBI gives no weights, so the ones in Halvor are our starting point and yours to change."],
  ["Tiers set without a person", "0", "The score is a suggestion until someone on your risk team approves it."],
  ["AI used in the scores and reports", "None", "People type, score and approve. The code adds up."],
];

export const NBFC_CONTROLS: Control[] = [
  ["people", "A person approves every tier", "/solutions/nbfc#tier"],
  ["log", "Decision history that is not edited", "/solutions/nbfc#tier"],
  ["eye", "Missing fields shown, never filled in", "/solutions/nbfc#inventory"],
  ["stop", "Switch-off tests recorded", "/solutions/nbfc#inventory"],
  ["lock", "Hashed passwords, rate-limited sign-in", "/security#controls"],
  ["shield", "What we do not claim", "/security#claims"],
];

export const NBFC_CONTROLS_BODY = "Halvor keeps the record of your models. It does not run them, change them or make lending decisions. Every request is scoped to your account, and the security page says plainly what Halvor does not claim.";

export const NBFC_FAQ: Array<[string, string]> = [
  ["Does the RBI guidance apply to us?", "It covers NBFCs in every layer: Base, Middle, Upper and Top. That is paragraph 4. Your compliance team should confirm how it applies to you."],
  ["Is there a deadline?", "The guidance of 3 December 2026 gives no start date. Halvor asks you to set your own due date for each requirement."],
  ["Do vendor models count?", "Yes. You answer for the results of models you buy as well as those you build. Credit bureau scores and vendor fraud scores belong on the list."],
  ["Does Halvor use AI to score our models?", "No. Your team answers the questions, simple arithmetic adds up the score, and a person approves the tier."],
  ["Will Halvor make us compliant?", "No software can promise that. Halvor keeps the list, the decisions, the open work and the evidence in one place. Your people do the work and make the judgements."],
  ["Is this live today?", "Not yet. The model inventory is a draft, tested with a made-up lender. We are looking for the first NBFCs to try it with."],
];
