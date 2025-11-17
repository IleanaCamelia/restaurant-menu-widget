// src/main.js

// === 1) Global styles & i18n ===
import { initI18n, setLang } from "./i18n.js";
import './styles/brand.css';
import './styles/widget.css';
import './styles/menu.css';
import './styles/home.css';
import './styles/video-cards.css';
import './styles/book.css';

// === 2) Components (JS-only) ===
import './components/contact.js';
import './components/top-bar.js';
import './components/site-footer.js';
import './components/demo-gallery.js';
import './components/menu-app.js'; // (fără dublură)

// === 3) Component skins/themes — ține-le ultimele ===
import './components/top-bar.css';

// ===== Utils =====
const BASE = import.meta.env.BASE_URL;
const assetUrl = (p) => !p ? '' : (/^https?:\/\//i.test(p) ? p : `${BASE}${p.replace(/^\//,'')}`);

// ===== Boot =====
window.addEventListener('DOMContentLoaded', async () => {
  // ---- I18n bootstrap: ?lang -> localStorage -> default (initI18n) ----
  const urlLang = new URLSearchParams(location.search).get('lang');
  const savedLang = localStorage.getItem('mf-lang');

  if (urlLang) {
    localStorage.setItem('mf-lang', urlLang);
    await setLang(urlLang, null, { updateURL: true });
  } else if (savedLang) {
    await setLang(savedLang, null, { updateURL: false });
  } else {
    await initI18n(); // alege defaultLang din /data/site.json sau 'en'
  }

  // ---- CTA din config (client mode) ----
  try {
    const res = await fetch(`${BASE}data/site.json`, { cache: 'no-store' });
    if (res.ok) {
      const cfg = await res.json();
      if (cfg?.mode === 'client' && cfg?.reserveUrl) {
        const ok = /^https:\/\//i.test(cfg.reserveUrl) || cfg.reserveUrl.startsWith('/');
        if (ok) {
          await customElements.whenDefined('top-bar');
          const tb = document.querySelector('top-bar');
          if (tb) {
            tb.setAttribute('cta-label', cfg.reserveLabel || 'Reserve');
            tb.setAttribute('cta-href',  cfg.reserveUrl);
          }
        }
      }
    }
  } catch { /* silent fallback */ }

  // ---- Montează/initializează menu-app (merge pentru ambele variante de markup) ----
  {
    const qs = (sel) => document.querySelector(sel);
    const urlLang2 = new URLSearchParams(window.location.search).get('lang');
    const savedLang2 = localStorage.getItem('mf-lang');
    const navLang = (navigator.language || 'en').slice(0,2).toLowerCase();
    const lang = (urlLang2 || savedLang2 || navLang || 'en').toLowerCase();

    const defaultSrc = `${BASE}data/drinks.json`;
    const hostDiv   = qs('#restaurant-menu'); // <div id="restaurant-menu" data-src="...">
    const existing  = qs('menu-app');         // <menu-app ...> deja în HTML

    if (existing) {
      if (!existing.getAttribute('data-src')) existing.setAttribute('data-src', defaultSrc);
      existing.setAttribute('lang', lang);
    } else if (hostDiv) {
      const src = hostDiv.getAttribute('data-src') || defaultSrc;
      const app = document.createElement('menu-app');
      app.setAttribute('data-src', src.startsWith('http') ? src : assetUrl(src));
      app.setAttribute('lang', lang);
      hostDiv.replaceWith(app);
    } else {
      // pe paginile fără meniu — liniște
    }
  }

  // ---- HERO & CATEGORY STRIP (dacă există în pagina curentă) ----
  (async function hydrateCategoryUI(){
    const hero  = document.getElementById('category-hero');
    const title = document.getElementById('story-title');
    const cards = document.querySelectorAll('.category-card');
    if (!hero || !title || !cards.length) return; // nu suntem pe menu.html

    // citește meniul
    let menu;
    try {
      const res = await fetch(`${BASE}data/drinks.json`, { cache: 'no-store' });
      if (!res.ok) return;
      menu = await res.json();
    } catch { return; }

    const urlLang = new URLSearchParams(location.search).get('lang');
    const lang = (urlLang || menu.i18n?.default || 'en').toLowerCase();
    const groups = menu.groups || {};

    // 1) populăm etichetele pe carduri
    cards.forEach((btn) => {
      const key = btn.dataset.group;
      const labelEl = btn.querySelector('.category-card__label');
      if (labelEl && groups[key]?.label) {
        labelEl.textContent = groups[key].label[lang] || key;
      }
    });

    // 2) activare + vizual hero
    function activateGroup(key){
      cards.forEach(b => b.removeAttribute('aria-current'));
      const active = document.querySelector(`.category-card[data-group="${key}"]`);
      if (active) active.setAttribute('aria-current', 'true');

      const g = groups[key];
      if (g?.image) {
        hero.style.setProperty('--hero-bg-image', `url('${assetUrl(g.image)}')`);
      }
      if (g?.label) {
        title.textContent = g.label[lang] || key;
      }

      // Dacă <menu-app> suportă filtrarea pe grup, setează atributul:
      // document.querySelector('menu-app')?.setAttribute('group', key);
    }

    // 3) click handlers
    cards.forEach(btn => btn.addEventListener('click', () => activateGroup(btn.dataset.group)));

    // 4) activare implicită
    activateGroup(groups['drinks'] ? 'drinks' : Object.keys(groups)[0] || 'drinks');
  })();

  // ---- Rotator video + click full-card pe features (dacă există) ----
  (function featureVideoRotator(){
    const root = document.querySelector('.feature-grid.videos');
    if (!root) return;

    const cards = [...root.querySelectorAll('.video-card')];
    if (!cards.length) return;

    const preferReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const DURATION = 4500;
    let idx = 0, timer = null, visible = true;

    function loadAndPlay(card){
      const v = card.querySelector('video.bg');
      if (!v) return;
      try { v.currentTime = 0; } catch {}
      if (!preferReduced && visible) v.play().catch(()=>{});
    }

    function stopOthers(except){
      cards.forEach(c => { if (c !== except) c.querySelector('video.bg')?.pause(); });
    }

    function activate(i){
      cards.forEach((c,j)=>c.classList.toggle('is-active', j===i));
      loadAndPlay(cards[i]); stopOthers(cards[i]);
    }

    function next(){ idx = (idx+1) % cards.length; activate(idx); }
    function start(){ stop(); activate(idx); timer = setInterval(next, DURATION); }
    function stop(){ if (timer){ clearInterval(timer); timer=null; } }

    const io = new IntersectionObserver(entries=>{
      visible = entries.some(e=>e.isIntersecting);
      if (visible && !timer && !preferReduced) start();
      else if (!visible) stop();
    }, { threshold: .35 });
    io.observe(root);

    // card-wide navigation
    cards.forEach(card=>{
      const link = card.dataset.link || '';
      if (!link) return;
      card.style.cursor = 'pointer';
      card.addEventListener('click', ()=> { window.open(link, '_blank', 'noopener'); });
    });

    if (preferReduced) activate(idx); else start();
  })();
});

// === 5) Delegări globale (în afara DOMContentLoaded ca să prindă și mutațiile ulterioare) ===

// a) Comutare limbă pe orice pagină (steaguri / linkuri cu data-lang)
document.addEventListener('click', async (e) => {
  const a = e.target.closest('[data-lang]');
  if (!a) return;
  e.preventDefault();
  const lang = a.getAttribute('data-lang');
  localStorage.setItem('mf-lang', lang);
  await setLang(lang, null, { updateURL: true });
});

// b) Buton „Preview” pe carduri (folosește data-href)
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.btn-preview');
  if (!btn) return;
  const href = btn.getAttribute('data-href');
  if (href) window.location.href = href;
});

// c) Smooth scroll DOAR dacă ancora există pe pagină
document.addEventListener('click', (e)=>{
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute('href');
  const el = document.querySelector(id);
  if (!el) return; // dacă nu există ancora, lăsăm navigația normală
  e.preventDefault();
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
});
