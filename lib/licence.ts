// The offer, in one place: what a lender buys, from whom and for how long.
// The licence page reads it. What is null is not decided or not confirmed yet,
// and the page then points to the order form instead of stating a guess.
export const LICENCE = {
  seller: "Fortheon",
  /** The registered company on the invoice, e.g. its name and GSTIN. */
  registeredName: null as string | null,
  gstin: null as string | null,
  /** The fee, and how long it lasts, e.g. "₹50,000 a year for one company". */
  fee: null as string | null,
  term: null as string | null,
  /** Who answers, how to reach them and how fast. */
  supportContact: null as string | null,
  supportPromise: null as string | null,
};
