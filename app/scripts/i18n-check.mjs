// 다국어 점검: node scripts/i18n-check.mjs [파일들...]
//  1) t("…") 열쇠 중 en·ja 사전에 없는 것
//  2) t() 밖에 남은 한국어 (주석 제외) — 옮기지 않은 화면 글자
// 사전은 lib/i18n/<언어>/*.ts 의 "열쇠": "값" 줄을 읽는다 (한 줄에 하나)
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1")), "..", "src");
const only = process.argv.slice(2).map((p) => path.resolve(p));
const files = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) { if (!p.includes(path.join("lib", "i18n"))) walk(p); }
    else if (/\.(ts|tsx)$/.test(f) && !p.endsWith(path.join("lib", "i18n.ts"))) files.push(p);
  }
})(root);

function dict(lang) {
  const dir = path.join(root, "lib", "i18n", lang);
  const keys = new Set();
  for (const f of fs.readdirSync(dir)) {
    const s = fs.readFileSync(path.join(dir, f), "utf8");
    for (const m of s.matchAll(/^\s*("(?:[^"\\]|\\.)*")\s*:/gm)) keys.add(JSON.parse(m[1]));
  }
  return keys;
}
function json(lang) {
  const f = path.join(root, "lib", "i18n", lang, "strings.json");
  return fs.existsSync(f) ? new Set(Object.keys(JSON.parse(fs.readFileSync(f, "utf8")))) : new Set();
}
const LANGS = ["en", "ja", "zh", "es", "fr", "de", "pt", "it", "vi", "th", "id"];
const D = Object.fromEntries(LANGS.map((l) => [l, l === "en" || l === "ja" ? dict(l) : json(l)]));

const missing = Object.fromEntries(LANGS.map((l) => [l, new Set()]));
const leftover = [];
const KO = /[가-힣]/;
for (const p of files) {
  if (only.length && !only.includes(p)) continue;
  const src = fs.readFileSync(p, "utf8");
  for (const m of src.matchAll(/\bt\(\s*("(?:[^"\\]|\\.)*")/g)) {
    const k = JSON.parse(m[1]);
    for (const l of LANGS) if (!D[l].has(k)) missing[l].add(k);
  }
  src.split(/\r?\n/).forEach((line, i) => {
    let s = line.replace(/\/\/.*$/, "").replace(/\{\/\*.*?\*\/\}/g, "").replace(/\/\*.*?\*\//g, "");
    s = s.replace(/\bt\(\s*"(?:[^"\\]|\\.)*"/g, "t(");
    if (KO.test(s)) leftover.push(`${path.relative(root, p)}:${i + 1}: ${line.trim().slice(0, 120)}`);
  });
}
for (const l of LANGS) {
  console.log(`\n[${l}] 사전에 없는 열쇠 ${missing[l].size}개`);
  for (const k of missing[l]) console.log("  " + JSON.stringify(k));
}
console.log(`\n[t() 밖 한국어] ${leftover.length}줄`);
for (const x of leftover) console.log("  " + x);
