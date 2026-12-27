// Builds public/rbi-model-risk-check.html: the readiness check as one page that
// needs no account, no server and no internet, to put on the site or send as a
// file. The questions come from the backend (lib/domain/modelInventory/readiness.js),
// so change them there and run:
//
//   BACKEND_DIR=../vantro-flow-backend node scripts/build-self-check.js
const fs = require("node:fs"), path = require("node:path");
const root = path.join(__dirname, "..");
const R = require(path.resolve(process.env.BACKEND_DIR || path.join(root, "../vantro-flow-backend"), "lib/domain/modelInventory/readiness.js"));

const yes = R.result(Object.fromEntries([...R.WHO.map((w) => [w.key, "Yes"]), ...R.QUESTIONS.map((q) => [q.key, "Yes"])])).rows;
const data = {
  who: R.WHO, answers: R.ANSWERS,
  questions: R.QUESTIONS.map((q) => ({ key: q.key, area: q.area, only: q.only, ask: q.ask, todo: q.todo, para: yes.find((r) => r.key === q.key).paragraphs })),
};
// The file carries its fonts. On the site, where the security policy allows only the site's own files, the second address is used.
const font = (family, file, weight) => `@font-face{font-family:"${family}";font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(root, "public/fonts", file)).toString("base64")}) format("woff2"),url(/fonts/${file}) format("woff2")}`;
const page = fs.readFileSync(path.join(__dirname, "self-check.template.html"), "utf8")
  .replace("/*FONTS*/", () => font("Newsreader", "newsreader-normal-latin.woff2", "200 800") + font("Inter", "inter-normal-latin.woff2", "100 900"))
  .replace("/*DATA*/null", () => JSON.stringify(data).replace(/</g, "\\u003c"))
  .replaceAll("{{RBI}}", () => R.RBI.title);
const out = path.join(root, "public/rbi-model-risk-check.html");
fs.writeFileSync(out, page);
console.log(`${out}: ${data.questions.length + data.who.length} questions, ${Math.round(page.length / 1024)} KB`);
