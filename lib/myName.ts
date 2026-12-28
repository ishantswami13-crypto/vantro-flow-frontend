// The name of the person who is signed in, for every "Your name" on the model
// inventory pages: what they typed last, or else the name on their account.
// Kept per account, so the next person on the same computer does not get it.

import { getUser } from "@/lib/api";

const key = () => `halvor_my_name:${getUser()?.id || ""}`;

export function lastName(): string {
  if (typeof window === "undefined") return "";
  try {
    // Never the company or the email address: those are not a person's name.
    return localStorage.getItem(key()) || (getUser() as { owner_name?: string | null } | null)?.owner_name?.trim() || "";
  } catch { return ""; }
}
export function keepName(name: string | undefined) {
  if (name === undefined) return;
  try { if (name.trim()) localStorage.setItem(key(), name.trim()); else localStorage.removeItem(key()); } catch { /* storage off */ }
}
/** Fields that mean the person who is typing. What they put there is remembered. */
export const isMine = (label: string) => /^(Your name|Who is asking|Who is answering)$/.test(label);
/** Filled in for the person who decides, but not remembered: a committee may be typed here. */
export const startsAsMe = (label: string) => isMine(label) || label === "Who is deciding";
