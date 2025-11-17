// src/components/i18n.js
const mem = { lang: null, dict: {} };

// === CONFIG ===
const TRANSLATE_ENDPOINT = '/api/translate'; // dacă nu ai backend, va rămâne fallback pe default
const CACHE_KEY = 'i18n-tr-cache-v1';

// — helpers —
function normalizeCfg(cfg) {
  const fallback = { languages: ["en"], defaultLang: "en" };
  if (!cfg || typeof cfg !== "object") return fallback;
  const langs = Array.isArray(cfg.languages) ? cfg.languages.map(s => String(s).toLowerCase()) : ["en"];
  const def = String(cfg.defaultLang || langs[0] || "en").toLowerCase();
  return { languages: langs.length ? langs : ["en"], defaultLang: def };
}

// utilitar pentru chei cu puncte: suportă și chei plate ("a.b") și imbricate
function get(obj, path) {
  if (!obj || !path) return null;
  if (Object.prototype.hasOwnProperty.call(obj, path)) return obj[path]; // cheie plată
  return path.split(".").reduce((o, k) => (o && o[k] != null ? o[k] : null), obj);
}

// cache simplu în localStorage pt traduceri (nu pentru limba curentă)
function loadCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}'); } catch { return {}; }
}
function saveCache(c) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch {}
}

async function translateMany(texts, to) {
  const cache = loadCache();
  const out = new Array(texts.length);
  const missing = [];
  const missIdx = [];

  for (let i = 0; i < texts.length; i++) {
    const t = texts[i] ?? '';
    const key = `${to}::${t}`;
    if (cache[key]) out[i] = cache[key];
    else { missing.push(t); missIdx.push(i); }
  }

  if (missing.length) {
    try {
      const res = await fetch(TRANSLATE_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type':'application/json' },
        body: JSON.stringify({ texts: missing, to })
      });
      if (res.ok) {
        const payload = await res.json();
        const arr = Array.isArray(payload?.translations) ? payload.translations : [];
        for (let j = 0; j < missIdx.length; j++) {
          const i = missIdx[j];
          const translated = arr[j] ?? texts[i];
          out[i] = translated || texts[i];
          cache[`${to}::${texts[i]}`] = out[i];
        }
        saveCache(cache);
      } else {
        for (const i of missIdx) out[i] = texts[i];
      }
    } catch {
      for (const i of missIdx) out[i] = texts[i];
    }
  }

  return out;
}

async function loadDictOrTranslate(lang, cfg) {
  // 1) încearcă fișierul limbii
  try {
    const r = await fetch(`/data/i18n/${lang}.json`, { cache: "no-store" });
    if (r.ok) return await r.json();
  } catch {}

  // 2) fallback: încarcă default și traduce valori
  const def = cfg.defaultLang || 'en';
  try {
    const r = await fetch(`/data/i18n/${def}.json`, { cache: "no-store" });
    if (!r.ok) throw new Error(`missing default dict ${def}`);
    const base = await r.json();

    if (lang === def) return base;

    const keys = Object.keys(base);
    const srcVals = keys.map(k => String(base[k] ?? ''));
    const outVals = await translateMany(srcVals, lang);
    const dict = {};
    for (let i = 0; i < keys.length; i++) dict[keys[i]] = outVals[i] ?? srcVals[i];
    return dict;
  } catch (e) {
    console.warn('[i18n] no dict available; using empty', e);
    return {};
  }
}

// — API public —
export async function initI18n(cfgInput = null) {
  let cfg = { languages: ["en"], defaultLang: "en" };
  try {
    const r = await fetch("/data/site.json", { cache: "no-store" });
    if (r.ok) cfg = await r.json();
  } catch {}
  cfg = normalizeCfg(cfg);

  const browser = (navigator.language || "en").slice(0,2).toLowerCase();
  let lang = cfg.languages.includes(browser) ? browser : cfg.defaultLang;

  await setLang(lang, cfg, { updateURL: false });
}

export async function setLang(lang, cfgInput = null, options = { updateURL: false }) {
  try {
    let cfg = cfgInput;
    if (!cfg) {
      try {
        const r = await fetch("/data/site.json", { cache: "no-store" });
        if (r.ok) cfg = await r.json();
      } catch {}
    }
    cfg = normalizeCfg(cfg);

    lang = String(lang || cfg.defaultLang || "en").toLowerCase();
    if (!cfg.languages.includes(lang)) lang = cfg.defaultLang;

    const dict = await loadDictOrTranslate(lang, cfg);

    mem.lang = lang;
    mem.dict = dict || {};

    applyTranslations();

    if (options?.updateURL) {
      const u = new URL(location.href);
      u.searchParams.set("lang", lang);
      history.replaceState({}, "", u);
    }

    document.dispatchEvent(new CustomEvent("i18n:change", { detail: { lang } }));
  } catch (e) {
    console.warn("[i18n] setLang failed", lang, e);
  }
}

export function applyTranslations(root = document) {
  root.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.getAttribute("data-i18n");
    const val = get(mem.dict, key);
    if (typeof val === "string") el.textContent = val;
  });
}

// opțional, dacă ai noduri injectate după load și vrei auto-apply:
// export function observeI18n(root = document){
//   const mo = new MutationObserver(() => applyTranslations(root));
//   mo.observe(root, { childList: true, subtree: true });
//   return mo;
// }
