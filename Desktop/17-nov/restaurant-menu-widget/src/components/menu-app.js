// ------------------------------
// MenuFlow <menu-app>
// Randare din /data/*.json
// - Drinks/Desserts: schema groups + sections (layout listă)
// - Food: schema gallery (layout grilă imagini)
// ------------------------------

import css from "./menu-app.css?inline";

// Config implicit (poți muta în /data/menu-groups.json)
const DEFAULT_GROUPS = {
  defaultGroup: "drinks",
  groups: [
    {
      id: "drinks",
      src: "/data/drinks.json",
      label: { en: "Drinks", ro: "Băuturi", es: "Bebidas" },
      image: "/assets/raw/hero/drinks.jpg"
    },
    {
      id: "food",
      src: "/data/food.json",
      label: { en: "Food", ro: "Mâncare", es: "Comida" },
      image: "/assets/raw/hero/food.jpg"
    },
    {
      id: "desserts",
      src: "/data/desserts.json",
      label: { en: "Desserts", ro: "Deserturi", es: "Postres" },
      image: "/assets/raw/hero/desserts.jpg"
    }
  ]
};

// (opțional) placeholder SVG pentru imagini lipsă
const SVG_PLACEHOLDER = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='160' height='120' preserveAspectRatio='xMidYMid slice'>
     <rect width='100%' height='100%' fill='#e5e7eb'/>
     <path d='M0 100 L50 60 L90 85 L120 70 L160 100 V120 H0 Z' fill='#d1d5db'/>
     <circle cx='110' cy='45' r='10' fill='#d1d5db'/>
   </svg>`
)}`;

// ---------- Utilitare ----------
function translate(obj, lang, fallback = "en") {
  if (!obj || typeof obj !== "object") return obj || "";
  const d = String(fallback || "en").toLowerCase();
  const l = String(lang || d).toLowerCase();
  return obj[l] ?? obj[d] ?? obj.en ?? obj.ro ?? obj.es ?? Object.values(obj)[0] ?? "";
}

function makeFormatter(lang, currency) {
  const l = (lang || "en").toLowerCase();
  const c = currency || "EUR";
  try {
    return new Intl.NumberFormat(l, { style: "currency", currency: c });
  } catch {
    return { format: (v) => (typeof v === "number" ? v.toFixed(2) : v) + " " + c };
  }
}

// ---------- HTML Template (Shadow DOM) ----------
const TPL = document.createElement("template");
TPL.innerHTML = `
  <style>${css}</style>
  <div class="mf-menu">
    <div class="mf-sections" part="sections"></div>
  </div>
`;

// ---------- Renderer special pentru FOOD (schema gallery) ----------
function renderFoodGalleryHTML(data, lang, fallback) {
  const tiles = Array.isArray(data.gallery) ? data.gallery : [];
  const df = (obj) => {
    if (!obj || typeof obj !== 'object') return '';
    const l = (lang || fallback || 'en').toLowerCase();
    return obj[l] || obj[fallback] || obj.en || Object.values(obj)[0] || '';
  };

  const cards = tiles.map(cat => {
    const imgs = (cat.items || []).slice(0, 4).map(it => it?.src).filter(Boolean);
    return `
      <article class="mf-food-tile" data-slug="${cat.id}">
        <div class="mf-food-tile__title">${df(cat.title)}</div>
        <div class="mf-food-tile__grid">
          ${imgs.map(src => `<img src="${src}" alt="" loading="lazy" onerror="this.style.opacity=.25">`).join('')}
        </div>
      </article>
    `;
  }).join('');

  return `
    <div class="mf-food-landing">
      <div class="mf-food-grid">
        ${cards || '<p>No food categories.</p>'}
      </div>
    </div>
  `;
}

// ==============================
// Web Component: <menu-app>
// ==============================
class MenuApp extends HTMLElement {
  static get observedAttributes() { return ["data-src", "lang"]; }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.appendChild(TPL.content.cloneNode(true));

    const initialGroups = DEFAULT_GROUPS.groups.map((entry) => {
      const id = String(entry.id || "").toLowerCase();
      return {
        ...entry,
        id,
        label: typeof entry.label === "object" ? { ...entry.label } : entry.label
      };
    });

    this.state = {
      data: null,
      lang: (this.getAttribute("lang") || (navigator.language || "en").slice(0, 2)).toLowerCase(),
      currency: "EUR",
      group: null, // drinks / food / desserts
      cache: new Map(),          // cache JSON per grup
      groups: initialGroups,
      groupsById: new Map(initialGroups.map((g) => [String(g.id || "").toLowerCase(), g])),
      defaultGroup: (DEFAULT_GROUPS.defaultGroup || initialGroups[0]?.id || "drinks").toLowerCase(),
      groupsConfigUrl: this.getAttribute("data-groups") || "/data/menu-groups.json",
      i18nDefault: "en"
    };

    this.$hero = null;
    this.$heroTitle = null;
    this.$cards = [];
    this._io = null;

    this._onGlobalLang = (e) => {
      const next = (e?.detail?.lang || "").toLowerCase();
      if (next && next !== this.state.lang) this.setLang(next);
    };
  }

  connectedCallback() {
    const ds = this.getAttribute("data-src");
    if (ds) {
      this.src = new URL(ds, document.baseURI).href;
      const def = this.#getGroupEntry(this.state.defaultGroup || 'drinks');
      if (def && !def.src) def.src = this.src;
    }

    // 👇 ADĂUGĂ ACEST BLOC ÎN connectedCallback(), o singură dată
    this._onGotoSection = (e) => {
      const { group, section } = e?.detail || {};

      // 1) comută pe grup (ex: 'food'), fără scroll imediat
      if (group) this.#activateCategory(String(group).toLowerCase(), { scroll: false, setHash: true });

      // 2) după ce se randază secțiunile, fă scroll la secțiunea cerută
      queueMicrotask(() => {
        if (!section) return;
        const norm = (s) => String(s||'')
          .toLowerCase()
          .normalize('NFD')
          .replace(/\p{Diacritic}/gu,'');  // fără diacritice

        const want = norm(section);
        const $secs = Array.from(this.shadowRoot.querySelectorAll('.mf-section'));
        const hit = $secs.find(s => {
          const title = s.querySelector('.mf-section__title')?.textContent || '';
          return norm(title).startsWith(want);
        });
        if (hit) hit.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    };

    // ascultă evenimentul pe componenta însăși
    this.addEventListener('menu:goto-section', this._onGotoSection);


        this.#loadGroupsIndex()
          .catch(err => {
            console.warn('[menu-app] Could not load groups index:', err);
          })
          .finally(async () => {
            if (this.src) {
              const def = this.#getGroupEntry(this.state.defaultGroup || 'drinks');
              if (def && !def.src) def.src = this.src;
            }

            this.#initCategoryStrip();
            this.#syncWidthTo('.category-strip');
            document.addEventListener('i18n:change', this._onGlobalLang);

            const initial = this.#resolveInitialGroup();
            this.state.group = initial;

            try {
              await this.loadGroup(initial);
              this.render();
              this.#refreshCategoryStripI18nAndImages();
              this.#activateCategory(initial, { scroll: false, setHash: true });
            } catch (e) {
              console.error('[menu-app] Failed to load initial group:', e);
              const c = this.shadowRoot.querySelector('.mf-sections');
              if (c) c.textContent = 'Nu s-a putut încărca meniul.';
            }
          });
      }

    disconnectedCallback() {
      document.removeEventListener("i18n:change", this._onGlobalLang);
      if (this._io) { this._io.disconnect(); this._io = null; }
      if (this._onGotoSection) this.removeEventListener('menu:goto-section', this._onGotoSection);
    }


  attributeChangedCallback(name, _old, value) {
    if (name === "data-src") {
      const attr = value || "/data/drinks.json";
      this.src = new URL(attr, document.baseURI).href;
      if (this.isConnected) this.load();
      return;
    }
    if (name === "lang") {
      const next = String(value || "").toLowerCase();
      if (next && next !== this.state.lang) this.setLang(next);
      else if (this.state.data) this.render();
    }
  }

  #resolveInitialGroup() {
    const hash = window.location.hash || "";
    const candidate =
      (hash.match(/grp=([a-z0-9_-]+)/i)?.[1] ||
        hash.match(/grp-([a-z0-9_-]+)/i)?.[1] ||
        "").toLowerCase();

    if (candidate && this.state.groupsById.has(candidate)) return candidate;
    if (this.state.group && this.state.groupsById.has(this.state.group)) return this.state.group;
    if (this.state.defaultGroup && this.state.groupsById.has(this.state.defaultGroup)) return this.state.defaultGroup;
    const first = this.state.groups[0]?.id;
    return first || "drinks";
  }

  async #loadGroupsIndex() {
    const src = this.state.groupsConfigUrl || "/data/menu-groups.json";
    try {
      const res = await fetch(src, { cache: "no-store" });
      const text = await res.text();
      if (!res.ok) throw new Error(`HTTP ${res.status} @ ${res.url}`);
      if ((res.headers.get("content-type") || "").includes("text/html") || text.trim().startsWith("<")) {
        throw new Error(`Expected JSON, got HTML @ ${res.url}`);
      }

      const json = JSON.parse(text);
      const fallbackLang = String(
        json?.i18n?.default ||
          json?.defaultLang ||
          json?.defaultLanguage ||
          json?.lang ||
          this.state.i18nDefault ||
          "en"
      ).toLowerCase();
      this.state.i18nDefault = fallbackLang;

      const list = Array.isArray(json?.groups) ? json.groups : [];
      const normalized = list.map((entry) => this.#normalizeGroupEntry(entry)).filter(Boolean);

      if (normalized.length) {
        this.state.groups = normalized;
        this.state.groupsById = new Map(normalized.map((g) => [String(g.id || "").toLowerCase(), g]));
        const def = String(json?.defaultGroup || "").toLowerCase();
        this.state.defaultGroup = (def && this.state.groupsById.has(def)) ? def : normalized[0].id;
      }
    } catch (err) {
      console.warn("[menu-app] loadGroupsIndex failed:", err);
    }
  }

  #normalizeGroupEntry(entry) {
    if (!entry || typeof entry !== "object") return null;

    const rawId = entry.id ?? entry.group ?? entry.slug ?? entry.key ?? entry.name;
    const id = String(rawId || "").trim().toLowerCase();
    if (!id) return null;

    const rawSrc = entry.src ?? entry.source;
    const src = String(rawSrc || `/data/${id}.json`).trim() || `/data/${id}.json`;

    const rawLabel = entry.label ?? entry.title ?? entry.name;
    const baseLang = this.state.i18nDefault || "en";
    let label;
    if (typeof rawLabel === "string") {
      label = { [baseLang]: rawLabel };
    } else if (rawLabel && typeof rawLabel === "object") {
      label = {};
      Object.entries(rawLabel).forEach(([lang, value]) => {
        const key = String(lang || "").toLowerCase();
        if (!key) return;
        label[key] = value;
      });
    } else {
      label = { [baseLang]: this.#titleCase(id) };
    }

    const image =
      typeof entry.image === "string"
        ? entry.image
        : typeof entry.hero === "string"
          ? entry.hero
          : typeof entry.cover === "string"
            ? entry.cover
            : undefined;

    const reserved = new Set(["id", "group", "slug", "key", "src", "source", "label", "title", "name", "image", "hero", "cover"]);
    const extras = {};
    Object.keys(entry).forEach((key) => {
      if (reserved.has(key)) return;
      const val = entry[key];
      if (val !== undefined) extras[key] = val;
    });

    const normalized = { id, src, label, ...extras };
    if (image && image.trim()) normalized.image = image.trim();
    return normalized;
  }

  #titleCase(value) {
    return String(value || "")
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  #getGroupEntry(id) {
    const key = String(id || "").toLowerCase();
    return this.state.groupsById.get(key) || null;
  }

  async loadGroup(group) {
    const g = String(group || this.state.defaultGroup || "drinks").toLowerCase();
    const entry =
      this.#getGroupEntry(g) ||
      this.#getGroupEntry(this.state.defaultGroup) ||
      this.state.groups[0] ||
      null;

    const candidateSrc =
      (entry && entry.src) ||
      (g === (this.state.defaultGroup || g) ? this.src : null) ||
      `/data/${g}.json`;
    const fetchUrl = new URL(candidateSrc, document.baseURI).href;

    if (this.state.cache.has(g)) {
      this.state.data = this.state.cache.get(g);
      this.state.currency = this.state.data.currency || entry?.currency || "EUR";
      return;
    }

    try {
      const res = await fetch(fetchUrl, { cache: "no-store" });
      const text = await res.text();
      if (!res.ok) throw new Error(`HTTP ${res.status} @ ${res.url}`);
      if ((res.headers.get("content-type") || "").includes("text/html") || text.trim().startsWith("<")) {
        throw new Error(`Expected JSON, got HTML @ ${res.url}`);
      }

      const data = JSON.parse(text) || {};
      const defaultLang = this.state.i18nDefault || "en";
      data.i18n = data.i18n || { default: defaultLang, supported: ["en", "ro", "es"] };

      // dacă JSON-ul nu definește groups, îl generăm din meta (pentru strip/hero)
      if (!data.groups) {
        data.groups = Object.fromEntries(
          this.state.groups.map((meta) => [
            meta.id,
            { label: meta.label, ...(meta.image ? { image: meta.image } : {}) }
          ])
        );
      }

      this.state.cache.set(g, data);
      this.state.data = data;
      this.state.currency = data.currency || entry?.currency || "EUR";
    } catch (err) {
      console.error("[menu-app] loadGroup failed", err);
      const c = this.shadowRoot.querySelector(".mf-sections");
      if (c) c.textContent = "Nu s-a putut încărca meniul.";
    }
  }

  async load() {
    try {
      const res = await fetch(this.src, { cache: "no-store" });
      const text = await res.text();
      if (!res.ok) throw new Error(`HTTP ${res.status} @ ${res.url}`);
      if ((res.headers.get("content-type") || "").includes("text/html") || text.trim().startsWith("<")) {
        throw new Error(`Expected JSON, got HTML @ ${res.url}`);
      }

      const data = JSON.parse(text) || {};
      const defaultLang = this.state.i18nDefault || "en";
      data.i18n = data.i18n || { default: defaultLang, supported: ["en", "ro", "es"] };

      if (!data.groups) {
        data.groups = Object.fromEntries(
          this.state.groups.map((meta) => [
            meta.id,
            { label: meta.label, ...(meta.image ? { image: meta.image } : {}) }
          ])
        );
      }

      this.state.data = data;
      this.state.currency = data.currency || "EUR";

      const availableGroups = Object.keys(data.groups || {}).map((key) => key.toLowerCase());
      if (!availableGroups.includes(this.state.group)) {
        const fallback =
          availableGroups.includes(this.state.defaultGroup) ? this.state.defaultGroup : availableGroups[0];
        if (fallback) this.state.group = fallback;
      }

      const supported = (data.i18n.supported || ["en", "ro", "es"]).map((x) => x.toLowerCase());
      if (!supported.includes(this.state.lang)) this.state.lang = (data.i18n.default || defaultLang).toLowerCase();

      this.state.cache.set(this.state.group, data);

      this.render();
      this.#refreshCategoryStripI18nAndImages();
      this.#activateCategory(this.state.group, { scroll: false, setHash: true });
    } catch (err) {
      console.error("[menu-app] load failed:", err);
      const c = this.shadowRoot.querySelector(".mf-sections");
      if (c) c.textContent = "Nu s-a putut încărca meniul.";
    }
  }

  setLang(lang) {
    const next = String(lang || "en").toLowerCase();
    this.state.lang = next;
    this.setAttribute("lang", next);

    const rtl = ["ar", "he", "fa", "ur"];
    this.shadowRoot.host.dir = rtl.includes(next) ? "rtl" : "ltr";

    if (this.state.data) {
      this.render();
      this.#refreshCategoryStripI18nAndImages();
    }
  }

  // ---------- Render ----------
render() {
  const data = this.state.data;
  if (!data) return;

  const lang = this.state.lang;
  const fmt = makeFormatter(lang, this.state.currency);

  const currentGroup =
    this.state.group ||
    Object.keys(data.groups || {})[0] ||
    "drinks";

  // --- FOOD (schema gallery, în Shadow DOM) ---
  if (currentGroup === "food" && Array.isArray(data.gallery)) {
    const container = this.shadowRoot.querySelector(".mf-sections");
    const fallback = (data.i18n?.default || this.state.i18nDefault || "en");
    container.innerHTML = renderFoodGalleryHTML(data, lang, fallback);

    // Lightbox pe imaginile din grilă (folosește dialogul global din Light DOM: #mf-lightbox)
    const grid = container.querySelector(".mf-food-grid");
    if (grid) {
      grid.addEventListener("click", (e) => {
        // 1) click pe IMAGINE → deschide lightbox
        const img = e.target.closest("img");
        if (img) {
          const dlg = document.getElementById("mf-lightbox");
          const big = document.getElementById("mf-lightbox-img");
          const closeBtn = dlg?.querySelector(".mf-close");

          if (dlg && big) {
            big.src = img.src;
            dlg.showModal();
            dlg.addEventListener("click", (ev) => { if (ev.target === dlg) dlg.close(); }, { once: true });
            if (closeBtn) closeBtn.onclick = () => dlg.close();
          }
          return; // nu propagăm către card
        }

        // 2) click pe CARD → (opțional) navigare către secțiunea din listă
        const card = e.target.closest(".mf-food-tile");
        if (card) {
          const slug = card.dataset.slug || "";
          this.dispatchEvent(new CustomEvent("menu:goto-section", { detail: { group: "food", section: slug } }));
        }
      });
    }

    // În layout gallery nu avem .mf-section => nu legăm observerul
    if (this._io) { this._io.disconnect(); this._io = null; }
    return;
  }

  // --- DRINKS / DESSERTS (schema sections, listă) ---
  const sections = (data.sections || []).filter(
    (s) => (s.group || "").toLowerCase() === currentGroup
  );

  const html = sections
    .map((sec, idx) => {
      const itemsHtml = (sec.items || [])
        .filter((it) => !it.hidden)
        .map((item) => {
          if (Array.isArray(item.sizes) && item.sizes.length) {
            const sizes = item.sizes
              .map(
                (sz) => `
                  <div class="mf-sz__label">${translate(sz.label, lang, data.i18n.default)}</div>
                  <div class="mf-sz__dots"></div>
                  <div class="mf-sz__price">${fmt.format(Number(sz.price))}</div>
                `
              )
              .join("");

            return `
              <div class="mf-line mf-line--sizes">
                <div class="mf-line__name">${translate(item.name, lang, data.i18n.default)}</div>
                <div class="mf-sizes">${sizes}</div>
                ${item.desc ? `<div class="mf-line__desc">${translate(item.desc, lang, data.i18n.default)}</div>` : ""}
              </div>
            `;
          }

          const price = Number(item.price);
          return `
            <div class="mf-line">
              <div class="mf-line__name">${translate(item.name, lang, data.i18n.default)}</div>
              <div class="mf-line__dots"></div>
              <div class="mf-line__price">${Number.isFinite(price) ? fmt.format(price) : ""}</div>
              ${item.desc ? `<div class="mf-line__desc">${translate(item.desc, lang, data.i18n.default)}</div>` : ""}
            </div>
          `;
        })
        .join("");

      return `
        <section class="mf-section ${idx === 0 ? "mf-section--first" : ""}"
                 data-group="${currentGroup}"
                 data-category="${translate(sec.title, lang, data.i18n.default)}">
          <div class="mf-section__head">
            <h2 class="mf-section__title">${translate(sec.title, lang, data.i18n.default)}</h2>
            ${sec.story ? `<p class="mf-section__story">${translate(sec.story, lang, data.i18n.default)}</p>` : ""}
          </div>
          <div class="mf-items">
            ${itemsHtml}
          </div>
        </section>
      `;
    })
    .join("");

  const sectionsHTML = html || "<p>Nu există secțiuni în acest grup.</p>";
  const container = this.shadowRoot.querySelector(".mf-sections");
  container.innerHTML = `
    <div class="mf-layout">
      <div class="mf-main">
        ${sectionsHTML}
      </div>
      <aside class="mf-aside" part="aside"></aside>
    </div>
  `;

  const aside = this.shadowRoot.querySelector(".mf-aside");
  if (aside) {
    const fmt2 = makeFormatter(this.state.lang, this.state.currency);
    aside.innerHTML = `
      <div class="card">
        <h3>${translate({ en: "Display", ro: "Afișare", es: "Vista" }, this.state.lang, this.state.data.i18n.default)}</h3>
        <div style="display:grid; gap:.5rem;">
          <label style="display:grid; gap:.25rem;">
            <span style="opacity:.8;">Language</span>
            <select id="mf-lang" style="background:#0f172a;color:#f8f7f5;border:1px solid #334155;border-radius:.5rem;padding:.4rem .6rem;">
              ${(this.state.data.i18n.supported || ["en", "ro", "es"])
                .map(code => `<option value="${code}" ${code === this.state.lang ? "selected" : ""}>${code.toUpperCase()}</option>`)
                .join("")}
            </select>
          </label>
          <div style="opacity:.8;">Currency: <strong>${this.state.currency}</strong></div>
        </div>
      </div>
    `;
    const sel = this.shadowRoot.getElementById("mf-lang");
    if (sel) sel.onchange = () => this.setLang(sel.value);
  }

  if (this._io) this._io.disconnect();
  this.#bindActiveSectionObserver();
}



  // ---------- Light DOM: hero + category strip ----------
  #initCategoryStrip() {
    this.$hero = document.getElementById("category-hero") || null;
    this.$heroTitle = document.getElementById("story-title") || null;

    const strip = document.querySelector(".category-strip");
    if (!strip) { this.$cards = []; return; }

    const sourceGroups = this.state.groups.length
      ? this.state.groups
      : DEFAULT_GROUPS.groups.map((entry) => ({
          id: String(entry.id || "").toLowerCase(),
          label: typeof entry.label === "object" ? entry.label : { en: entry.label },
          image: entry.image
        }));

    strip.innerHTML = sourceGroups.map(entry => `
      <button class="category-card" type="button" data-group="${entry.id}" aria-current="false">
        <span class="category-card__label"></span>
      </button>
    `).join("");

    this.$cards = Array.from(strip.querySelectorAll(".category-card"));

    this.$cards.forEach((card) => {
      const g = (card.dataset.group || "").toLowerCase();
      card.addEventListener("click", () => this.#activateCategory(g));
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this.#activateCategory(g); }
      });
    });

    this.#refreshCategoryStripI18nAndImages();
  }

  #refreshCategoryStripI18nAndImages() {
    if (!this.$cards.length) return;

    const data = this.state.data;
    const lang = this.state.lang;
    const defaultLang =
      data?.i18n?.default ||
      this.state.i18nDefault ||
      (Array.isArray(data?.i18n?.supported) ? data.i18n.supported[0] : "en");

    this.$cards.forEach((card) => {
      const group = (card.dataset.group || "").toLowerCase();
      const metaFromData = data?.groups?.[group];
      const metaFromConfig = this.#getGroupEntry(group);

      const labelSource =
        metaFromData?.label ||
        metaFromConfig?.label ||
        (metaFromConfig?.name ? { [defaultLang]: metaFromConfig.name } : null) ||
        { [defaultLang]: this.#titleCase(group) };

      const lbl = card.querySelector(".category-card__label");
      if (lbl) lbl.textContent = translate(labelSource, lang, defaultLang);

      const image = metaFromData?.image || metaFromConfig?.image;
      if (image) {
        card.dataset.image = image;
        card.style.setProperty("--card-image", `url("${image}")`);
        const pre = new Image(); pre.src = image;
      } else {
        card.style.removeProperty("--card-image");
        delete card.dataset.image;
      }
    });
  }

  #activateCategory(group, opts = { scroll: true, setHash: true }) {
    const g = String(group || "").toLowerCase();
    if (!g) return;

    this.state.group = g;
    this.$cards.forEach((c) => c.setAttribute("aria-current", String((c.dataset.group || "").toLowerCase() === g)));

    const configMeta = this.#getGroupEntry(g);
    const dataMeta = this.state.data?.groups?.[g];
    const defaultLang = this.state.data?.i18n?.default || this.state.i18nDefault || "en";

    const initialImage = dataMeta?.image || configMeta?.image;
    if (this.$hero) {
      if (initialImage) this.$hero.style.setProperty("--hero-image", `url("${initialImage}")`);
      else this.$hero.style.removeProperty("--hero-image");
    }

    const initialLabel = translate(
      dataMeta?.label || configMeta?.label || { [defaultLang]: this.#titleCase(g) },
      this.state.lang,
      defaultLang
    );
    if (this.$heroTitle) this.$heroTitle.textContent = initialLabel;

    this.loadGroup(g).then(() => {
      this.render();
      this.#refreshCategoryStripI18nAndImages();

      const latestMeta = this.state.data?.groups?.[g];
      const effectiveDefaultLang = this.state.data?.i18n?.default || defaultLang;

      const heroImage = latestMeta?.image || configMeta?.image;
      if (this.$hero) {
        if (heroImage) this.$hero.style.setProperty("--hero-image", `url("${heroImage}")`);
        else this.$hero.style.removeProperty("--hero-image");
      }

      const heroLabel = translate(
        latestMeta?.label || configMeta?.label || { [effectiveDefaultLang]: this.#titleCase(g) },
        this.state.lang,
        effectiveDefaultLang
      );
      if (this.$heroTitle) this.$heroTitle.textContent = heroLabel;

      if (opts.scroll !== false) {
        const first = this.shadowRoot.querySelector(`.mf-section[data-group="${g}"]`);
        if (first) first.scrollIntoView({ behavior: "smooth", block: "start" });
      }

      if (opts.setHash !== false) {
        history.replaceState(null, "", `#grp=${g}`);
      }
    });
  }

  #bindActiveSectionObserver() {
    const root = this.shadowRoot.querySelector(".mf-sections");
    const sections = Array.from(this.shadowRoot.querySelectorAll(".mf-section"));
    if (!root || !sections.length) return;

    this._io = new IntersectionObserver(
      (entries) => {
        const vis = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!vis) return;

        const g = (vis.target.getAttribute("data-group") || "").toLowerCase();
        this.#activateCategory(g, { scroll: false, setHash: true });
      },
      { root, rootMargin: "0px 0px -60% 0px", threshold: [0.25, 0.5, 0.75] }
    );

    sections.forEach((s) => this._io.observe(s));
  }

  #syncWidthTo(selector = '.category-strip') {
    const ref = document.querySelector(selector) || document.getElementById('category-hero');
    if (!ref) return;

    const apply = () => {
      const rect = ref.getBoundingClientRect();
      const cs = getComputedStyle(ref);
      const padL = parseFloat(cs.paddingLeft) || 0;
      const padR = parseFloat(cs.paddingRight) || 0;
      const w = Math.round(rect.width);
      this.style.setProperty('--mf-maxw', w + 'px');
      this.style.setProperty('--mf-pad-x', Math.max(padL, padR) + 'px');
    };

    apply();
    this._roWidth && this._roWidth.disconnect();
    this._roWidth = new ResizeObserver(apply);
    this._roWidth.observe(ref);
    window.addEventListener('resize', apply, { passive: true });
  }
}

if (!customElements.get("menu-app")) {
  customElements.define("menu-app", MenuApp);
} 