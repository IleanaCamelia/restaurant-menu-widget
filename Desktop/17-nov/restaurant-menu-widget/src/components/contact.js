


// ===== Helpers =====
const $ = (sel) => document.querySelector(sel);
const setText = (sel, txt) => { const el = $(sel); if (el && typeof txt === 'string') el.textContent = txt; };
const setStatus = (msg, kind = 'info') => {
  const statusEl = $('#form-status');
  if (!statusEl) return;
  statusEl.textContent = msg;
  statusEl.classList.remove('error', 'success');
  if (kind !== 'info') statusEl.classList.add(kind);
};
const deepMerge = (base, override) => {
  const out = { ...base };
  if (!override || typeof override !== 'object') return out;
  for (const [k, v] of Object.entries(override)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      out[k] = deepMerge(base[k] || {}, v);
    } else {
      out[k] = v;
    }
  }
  return out;
};

// ===== Default config (funcționează out-of-the-box pe Netlify Forms) =====
const defaultConfig = {
  contact: {
    service: 'netlify',        // 'netlify' (fără chei) sau 'formspree'
    endpoint: '',              // necesar DOAR pentru Formspree
    labels: {
      title: 'Contact MenuFlow',
      intro: 'Contactează-ne pentru integrarea widgetului, consultanță de brand sau proiecte personalizate.',
      name: 'Nume',
      email: 'Email',
      message: 'Mesaj',
      submit: 'Trimite mesajul'
    },
    placeholders: {
      name: 'Numele tău complet',
      email: 'nume@exemplu.com',
      message: 'Spune-ne scopul: demo, integrare, proiect custom…'
    },
    messages: {
      sending: 'Se trimite…',
      success: 'Mulțumim! Ți-am primit mesajul.',
      error: 'A apărut o problemă la trimitere.',
      invalid: 'Completează corect câmpurile.'
    }
  }
};

// ===== Elemente =====
const form = $('#contact-form');
const submitBtn = $('#submit-btn');
const ts = $('#ts');

(async function init() {
  // 1) Încarcă owner.json (obligatoriu) și theme.json (opțional) din public/config/
  let owner = {};
  try {
    const res = await fetch('/config/owner.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('Nu pot încărca /config/owner.json');
    owner = await res.json();
  } catch (e) {
    console.warn('owner.json lipsă sau invalid. Folosesc fallback-uri.', e);
  }

  try {
    const themeRes = await fetch('/config/theme.json', { cache: 'no-store' });
    if (themeRes.ok) {
      const theme = await themeRes.json();
      applyTheme(theme);
    }
  } catch (_) { /* tema e opțională */ }

  // 2) Config finală: default + override din owner.contact (dacă există)
  const cfg = deepMerge(defaultConfig, { contact: owner.contact || {} }).contact;

  // 3) UI dinamic
  setText('#contact-title', cfg.labels.title);
  setText('#contact-intro', cfg.labels.intro);
  setText('#label-name', cfg.labels.name);
  setText('#label-email', cfg.labels.email);
  setText('#label-message', cfg.labels.message);

  const nameEl = document.getElementById('name');
  const emailEl = document.getElementById('email');
  const msgEl = document.getElementById('message');
  if (nameEl) nameEl.placeholder = cfg.placeholders.name || '';
  if (emailEl) emailEl.placeholder = cfg.placeholders.email || '';
  if (msgEl) msgEl.placeholder = cfg.placeholders.message || '';
  if (submitBtn) submitBtn.textContent = cfg.labels.submit || 'Trimite';

  if (ts) ts.value = String(Date.now());

  // 4) Configurează serviciul
  if (!form) return;
  if (cfg.service === 'formspree') {
    if (!cfg.endpoint) console.warn('Formspree selectat, dar contact.endpoint lipsește în owner.json');
    form.action = cfg.endpoint || '';
  } else if (cfg.service === 'netlify') {
    form.setAttribute('name', 'contact');
    form.setAttribute('data-netlify', 'true');
    form.setAttribute('netlify-honeypot', 'company');
  }

  // 5) Submit handler (AJAX) cu fallback Netlify/Formspree
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!submitBtn) return;

    const data = new FormData(form);

    // Anti-spam
    const company = (data.get('company') || '').toString().trim();
    const tsVal = (data.get('ts') || '').toString();
    const tooFast = Date.now() - Number(tsVal || 0) < 1500;

    // Validări simple
    const nameVal = (data.get('name') || '').toString().trim();
    const emailVal = (data.get('email') || '').toString().trim();
    const msgVal = (data.get('message') || '').toString().trim();
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal);

    if (company || tooFast || nameVal.length < 2 || msgVal.length < 10 || !emailOk) {
      setStatus(cfg.messages.invalid, 'error');
      return;
    }

    submitBtn.disabled = true;
    setStatus(cfg.messages.sending);

    try {
      if (cfg.service === 'netlify') {
        // Netlify Forms: urlencoded către aceeași pagină
        const enc = new URLSearchParams();
        data.forEach((v, k) => enc.append(k, String(v)));
        enc.append('form-name', 'contact'); // necesar pt Netlify
        const resp = await fetch(window.location.pathname, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: enc.toString()
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      } else {
        // Formspree
        if (!form.action) throw new Error('Formspree endpoint lipsește (form.action gol)');
        const resp = await fetch(form.action, {
          method: 'POST',
          headers: { 'Accept': 'application/json' },
          body: data
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      }

      setStatus(cfg.messages.success, 'success');
      form.reset();
      if (ts) ts.value = String(Date.now());
    } catch (err) {
      console.error(err);
      setStatus(cfg.messages.error, 'error');
    } finally {
      submitBtn.disabled = false;
    }
  });
})();

// ===== Aplică variabile CSS din theme.json (opțional) =====
function applyTheme(theme) {
  if (!theme || typeof theme !== 'object') return;
  if (theme.cssVars && typeof theme.cssVars === 'object') {
    const root = document.documentElement;
    for (const [k, v] of Object.entries(theme.cssVars)) {
      root.style.setProperty(k, String(v));
    }
  }
}
