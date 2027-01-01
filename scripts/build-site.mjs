// Builds the public Halvor website as plain files in site-dist/, for Cloudflare
// Pages or any static host:  npm run build:site
//
// The app and the website share this repository, but only the website is ready
// to go out, so this copies the public pages listed below into a scratch folder
// and exports that. Nothing from the signed-in app, its API client pages or the
// earlier finance pages is in the result. A new public page goes in PAGES.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WORK = path.join(ROOT, ".site-build");
const OUT = path.join(ROOT, "site-dist");

const PAGES = ["access", "company", "legal", "platform", "pricing", "privacy", "readiness-pack", "security", "solutions", "terms"];
// Parts of those folders that belong to the app or the earlier product.
const LEFT_OUT = ["app/access/status", "app/platform/[slug]"];
const PUBLIC = ["branding", "fonts", "film/model-risk.mp4", "film/model-risk.webm", "film/model-risk-poster.jpg"];
const CONFIG = ["components", "lib", "assets", "next.config.js", "postcss.config.mjs", "tailwind.config.ts", "tsconfig.json", "package.json"];
/** Cloudflare Pages refuses any file over 25 MiB. */
const MAX_BYTES = 25 * 1024 * 1024;

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.halvorlabs.com").replace(/\/+$/, "");

const copy = (rel) => {
  const from = path.join(ROOT, rel);
  if (!existsSync(from)) throw new Error(`build-site: ${rel} is missing`);
  mkdirSync(path.dirname(path.join(WORK, rel)), { recursive: true });
  cpSync(from, path.join(WORK, rel), { recursive: true });
};
const files = (dir) => readdirSync(dir, { withFileTypes: true, recursive: true })
  .filter((e) => e.isFile()).map((e) => path.join(e.parentPath ?? e.path, e.name));

rmSync(WORK, { recursive: true, force: true });
rmSync(OUT, { recursive: true, force: true });

for (const e of readdirSync(path.join(ROOT, "app"), { withFileTypes: true })) if (e.isFile()) copy(`app/${e.name}`);
PAGES.forEach((p) => copy(`app/${p}`));
LEFT_OUT.forEach((p) => rmSync(path.join(WORK, p), { recursive: true, force: true }));
PUBLIC.forEach((p) => copy(`public/${p}`));
// Halvor logo film ships as base64 text in the repo; decode to a real mp4.
mkdirSync(path.join(WORK, "public/film"), { recursive: true });
const filmB64 = readdirSync(path.join(ROOT, "public/film"))
  .filter((f) => f.startsWith("halvor-logo-animation.mp4.b64."))
  .sort((a, b) => Number(a.split(".").pop()) - Number(b.split(".").pop()))
  .map((f) => readFileSync(path.join(ROOT, "public/film", f), "utf8")).join("");
writeFileSync(path.join(WORK, "public/film/halvor-logo-animation.mp4"), Buffer.from(filmB64, "base64"));
CONFIG.forEach(copy);
writeFileSync(path.join(WORK, "public/manifest.json"), JSON.stringify({
  name: "Halvor by Fortheon", short_name: "Halvor", description: "Model risk for NBFCs.", start_url: "/", display: "browser",
  background_color: "#F7F4EE", theme_color: "#F7F4EE",
  icons: [192, 512].map((n) => ({ src: `/branding/halvor-icon-light-${n}.png`, sizes: `${n}x${n}`, type: "image/png" })),
}));

const env = { ...process.env, NODE_ENV: "production", NEXT_PUBLIC_SITE_ONLY: "1", NEXT_PUBLIC_SITE_URL: SITE_URL };
const run = spawnSync(process.execPath, [path.join(ROOT, "node_modules/next/dist/bin/next"), "build"], { cwd: WORK, env, stdio: "inherit" });
if (run.status !== 0) process.exit(run.status ?? 1);
renameSync(path.join(WORK, "out"), OUT);

// Social cards are exported with no file ending, so their type is set here.
const cards = files(OUT).map((f) => "/" + path.relative(OUT, f).split(path.sep).join("/")).filter((f) => /\/opengraph-image[^/.]*$/.test(f));
const csp = [
  "default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
  "font-src 'self'", "media-src 'self'", "connect-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
].join("; ");
writeFileSync(path.join(OUT, "_headers"), `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Strict-Transport-Security: max-age=31536000
  Content-Security-Policy: ${csp}

/_next/static/*
  Cache-Control: public, max-age=31536000, immutable

/fonts/*
  Cache-Control: public, max-age=2592000
${cards.map((c) => `\n${c}\n  Content-Type: image/png\n`).join("")}`);
writeFileSync(path.join(OUT, "_redirects"), "/pilots /readiness-pack 301\n");

// Fail rather than publish a dead link, an app page or a file the host refuses.
const problems = [];
const built = files(OUT);
const pageFor = (p) => ["", ".html", "/index.html"].some((end) => existsSync(path.join(OUT, p + end)) && !(end === "" && p === "/")) || p === "/";
for (const f of built) {
  if (readFileSync(f).length > MAX_BYTES) problems.push(`${path.relative(OUT, f)} is over 25 MiB`);
  if (!f.endsWith(".html")) continue;
  const html = readFileSync(f, "utf8");
  for (const [, href] of html.matchAll(/<a\b[^>]*\shref="(\/[^"#?]*)/g)) if (!pageFor(href)) problems.push(`${path.relative(OUT, f)} links to ${href}, which is not in the website`);
}
if (problems.length) { console.error("build-site: not ready\n  " + [...new Set(problems)].join("\n  ")); process.exit(1); }

rmSync(WORK, { recursive: true, force: true });
console.log(`build-site: ${built.length} files in site-dist/ for ${SITE_URL}`);
