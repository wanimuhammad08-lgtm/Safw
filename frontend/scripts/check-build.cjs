// Enforce the entry bundle budget and scan generated public assets without printing matches.
const { readFileSync, readdirSync } = require("node:fs");
const { join, resolve } = require("node:path");
const { gzipSync } = require("node:zlib");
const { parse } = require("dotenv");

const root = resolve(__dirname, "..");
const build = resolve(root, process.env.BUILD_PATH || "build");
const manifest = JSON.parse(readFileSync(join(build, ".vite/manifest.json"), "utf8"));
const follow = "src/components/quran/FollowReader.jsx";
if (!manifest["src/pages/QuranListening.jsx"]?.dynamicImports?.includes(follow)
    || !manifest[follow]?.dynamicImports?.includes("src/components/quran/VoiceClip.jsx")) {
  throw new Error("Recitation tools must load the VoiceClip React component");
}
const initial = new Set();
function include(id) {
  if (initial.has(id)) return;
  initial.add(id);
  for (const dependency of manifest[id].imports || []) include(dependency);
}
include("index.html");
const scripts = [...initial].map(id => manifest[id].file).filter(name => name.endsWith(".js"));
if (!scripts.length) throw new Error("No entry script found");
let raw = 0;
let compressed = 0;
for (const file of scripts) {
  const script = readFileSync(join(build, file));
  raw += script.length;
  compressed += gzipSync(script).length;
}
console.log("Initial JS", raw, "bytes,", compressed, "bytes gzip");
if (raw >= 1000000 || compressed >= 200000) throw new Error("Initial JS exceeds its budget");

const keys = /^(?:QURAN_FOUNDATION_CLIENT_SECRET|SUPABASE_SERVICE_ROLE_KEY|SUNNAH_API_KEY|GROQ_API_KEY|GEMINI_API_KEY|MONGO_URL|TABITOKEN_API_KEY)$/;
const secrets = new Set();
function collect(env) {
  for (const [key, value] of Object.entries(env)) {
    if (keys.test(key) && typeof value === "string" && value.length >= 12) secrets.add(value);
  }
}
collect(process.env);
for (const path of ["../backend/.env", ".env", ".env.production", ".env.local"]) {
  try { collect(parse(readFileSync(resolve(root, path)))); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
}
for (const file of readdirSync(build, { recursive: true })) {
  if (!/\.(html|m?js|map|css|json)$/.test(file)) continue;
  const text = readFileSync(join(build, file), "utf8");
  if (/-----BEGIN (?:RSA |EC )?PRIVATE KEY-----|sb_secret_[A-Za-z0-9_-]{20,}|QURAN_FOUNDATION_CLIENT_SECRET|SUPABASE_SERVICE_ROLE_KEY/.test(text)
    || Array.from(secrets).some(value => text.includes(value))) {
    throw new Error("Possible server credential in " + file);
  }
}
console.log("Bundle checks passed");
