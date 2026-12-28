// The offline build: Halvor on a customer's own machine with no internet
// (backend repo, deploy/offline). It is the lender pilot, so it is the model
// inventory and the account page. The chat, outreach, billing and the public
// site need the internet or a hosted AI model, and are not in it.
//
// Set at build time, so a normal build carries none of this.
export const OFFLINE = process.env.NEXT_PUBLIC_HALVOR_OFFLINE === "true";
/** The server refuses shorter ones; see lib/auth/passwordRule.js there. */
export const MIN_PASSWORD = OFFLINE ? 12 : 8;

// Where a signed-in person starts.
export const APP_HOME = OFFLINE ? "/models" : "/bridge";

// Everything a browser can open in the offline build. Any other address goes
// to APP_HOME, or to sign-in.
const OFFLINE_PAGES = ["/login", "/models", "/settings"];

export function inThisBuild(href: string): boolean {
  if (!OFFLINE) return true;
  const path = href.split(/[?#]/)[0];
  return OFFLINE_PAGES.some((p) => path === p || path.startsWith(p + "/"));
}
