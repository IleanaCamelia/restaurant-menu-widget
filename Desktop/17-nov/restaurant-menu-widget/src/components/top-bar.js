// src/components/top-bar.js
const TPL = document.createElement('template');
TPL.innerHTML = `
  <style>
   :host{
    position: sticky;
    top:0;
    z-index:9999;
    display:block;
    background-color: var(--tb-bg, #1f1a17);
    background-image: var(--tb-bg-image, none);
    background-size: var(--tb-bg-size, cover);
    background-position: var(--tb-bg-pos, center);
    background-repeat: no-repeat;
    background-attachment: var(--tb-bg-attachment, scroll);
    color: var(--tb-fg, #f8f7f5);
    font-family: var(--tb-font, ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial);
    border-bottom: 0.0625rem solid var(--tb-border, #2a2421);
    -webkit-tap-highlight-color: transparent;
    box-shadow: var(--tb-shadow, 0 0.125rem 0.75rem rgba(0,0,0,.25));
  }

  .wrap{
    position: relative;
    z-index: 2;
    margin:0 auto;
    max-width: var(--tb-maxw, 75rem);
    height: var(--tb-h, 4.5rem);
    display:grid;
    grid-template-columns: auto 1fr auto;
    align-items:center;
    gap: var(--tb-gap, 1.5rem);
    padding: 0 var(--tb-padding-x, 1rem);  /* ← singura linie de padding */
    box-sizing: border-box;
  }


  .brand{
    display:flex;
    align-items:center;
    gap:0.75rem;
    text-decoration:none;
    color:inherit;
  }
  .logo {
    width: var(--tb-logo-size, 2.5rem);
    height: var(--tb-logo-size, 2.5rem);
    border-radius: var(--tb-logo-radius, 0.5rem);
 }


  /* << nou: logo ca IMG, nu background >> */
  .brand img.logo{
    width: var(--tb-logo-size, 2.5rem);
    height: var(--tb-logo-size, 2.5rem);
    border-radius: var(--tb-logo-radius, 0.5rem);
    object-fit: contain;
    display: inline-block;
  }

  .name{
    font-weight:800;
    letter-spacing:0.3px;
  }

  nav{ justify-self:center; }
  ul{ list-style:none; padding:0; margin:0; display:flex; gap:1.125rem; }

  a.nav{
    color: var(--tb-fg, #ffffff);
    text-decoration:none;
    padding:0.5rem 0.625rem;
    border-radius:0.625rem;
    position:relative;
    transition: background .18s ease, color .18s ease, transform .18s ease;
    line-height:1;
  }
  a.nav:hover{
    background: var(--tb-nav-hover, rgba(255,255,255,.06));
    transform: translateY(-0.0625rem);
  }
  a.nav[aria-current="page"]{
    background: var(--tb-nav-active, rgba(255,255,255,.10));
  }

  .cta{
    text-decoration:none;
    color: var(--tb-cta-fg, #1b140f);
    background: var(--tb-accent, #ff6b00);
    padding:0.625rem 0.875rem;
    border-radius:0.75rem;
    font-weight:700;
    display:inline-flex;
    gap:0.5rem;
    align-items:center;
    box-shadow: var(--tb-cta-shadow, 0 0.25rem 0.875rem rgba(0,0,0,.25));
    transition: transform .15s ease, box-shadow .15s ease, background .15s ease;
  }

  .desk{ display:flex; }
  .mobile{ display:none; }

  button.menu{
    background:transparent;
    color: var(--tb-fg, #f8f7f5);
    border:0.0625rem solid var(--tb-border, #2a2421);
    border-radius:0.625rem;
    padding:0.5rem 0.625rem;
    display:flex;
    align-items:center;
    gap:0.5rem;
    cursor:pointer;
  }

  .drawer{ display:none; }

  @media (max-width:56.25rem){
    .wrap{ grid-template-columns:auto auto auto; }
    nav.desk, a.cta.desk{ display:none; }
    .mobile{ display:flex; justify-self:end; align-items:center; gap:0.625rem; }
    .drawer[open]{ display:block; background: var(--tb-bg, #1f1a17); border-top:0.0625rem solid var(--tb-border, #2a2421); }
    .drawer nav{ padding:0.625rem 0; }
    .drawer ul{ flex-direction:column; padding:0.625rem 1rem; }
    .drawer a.nav{ padding:0.75rem 0.625rem; }
    .drawer .cta{ margin:0.625rem 1rem; display:inline-block; }
  }

  :host(.shrink) .wrap{ height: var(--tb-h-shrink, 3.5rem); }
  </style>

  <div class="wrap">
    <a class="brand" href="/" aria-label="Homepage">
      <img class="logo" part="logo-img" alt="">
      <span class="name" part="brand"></span>
    </a>

    <nav class="desk" aria-label="Primary"><ul class="nav-list"></ul></nav>
    <a class="cta desk" href="#" part="cta"></a>

    <div class="mobile">
      <button class="menu" aria-label="Open menu" aria-expanded="false" aria-controls="drawer">
        <svg width="20" height="20" aria-hidden="true" viewBox="0 0 24 24">
          <path fill="currentColor" d="M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z"/>
        </svg>
        Menu
      </button>
    </div>
  </div>

  <div id="drawer" class="drawer" hidden>
    <nav aria-label="Mobile">
      <ul class="nav-list"></ul>
      <a class="cta" href="#" part="cta"></a>
    </nav>
  </div>
`;



class TopBar extends HTMLElement {
  static get observedAttributes(){ return ['brand','links','cta-label','cta-href','logo-src']; }

  constructor(){
    super();
    this.attachShadow({mode:'open'}).appendChild(TPL.content.cloneNode(true));
    this._owner = null;
    this._onScroll = this._onScroll.bind(this);
  }

  connectedCallback(){ this._init(); }
  disconnectedCallback(){ window.removeEventListener('scroll', this._onScroll); }
  attributeChangedCallback(name){
    if (!this.isConnected) return;
    if (name === 'links') this._renderLinks();
    if (name === 'brand' || name === 'logo-src') this._setBrand(this.getAttribute('brand'));
    if (name === 'cta-label' || name === 'cta-href') this._setCTA();
  }

async _init(){
  // owner.json optional
  const base = (import.meta && import.meta.env && import.meta.env.BASE_URL) || '/';
  const url  = new URL('config/owner.json', window.location.origin + base).toString();
  try {
    const r = await fetch(url, { cache:'no-store' });
    if (r.ok) this._owner = await r.json();
  } catch {}

  // === aplică variabile CSS din owner.json înainte de brand ===
  if (this._owner?.brand?.logoSize) {
    this.style.setProperty('--tb-logo-size', this._owner.brand.logoSize);
  }
  if (this._owner?.brand?.logoRadius) {
    this.style.setProperty('--tb-logo-radius', this._owner.brand.logoRadius);
  }

  // setează text brand după owner.json sau atributul din HTML
  const brandText = this._owner?.brand ?? this.getAttribute('brand') ?? 'MenuFlow';

  this._setBrand(brandText);
  this._setCTA();
  this._renderLinks();
  this._wireMobile();

  // daypart
  this._applyDaypart(this._computeDaypart());
  this._scheduleDaypartTick();

  window.addEventListener('scroll', this._onScroll, { passive:true });
  this._onScroll();
}


_setBrand(text){
  // 1) Nume brand (acceptă owner.brand ca string SAU obiect)
  const ownerBrand = this._owner?.brand;
  const name =
    (typeof ownerBrand === 'string' ? ownerBrand : ownerBrand?.name) ||
    text ||
    'MenuFlow';

  const nameEl = this.shadowRoot.querySelector('.brand .name');
  if (nameEl) nameEl.textContent = name;

  // 2) Element logo (IMG)
  const imgEl = this.shadowRoot.querySelector('.brand img.logo');

  // 3) Sursa logo în ordinea priorității:
  //    CSS var -> atributul `logo-src` -> owner.brand.logoUrl / owner.logo_url -> fallback SVG
  const cssVar = getComputedStyle(this).getPropertyValue('--tb-logo-url').trim();
  const cssUrl = cssVar
    ? cssVar.replace(/^url\((.*)\)$/,'$1').replace(/["']/g,'')
    : '';

  const attrUrl  = (this.getAttribute('logo-src') || '').trim();
  const ownerUrl =
    (typeof ownerBrand === 'object' ? ownerBrand?.logoUrl : '') ||
    (this._owner?.logo_url || '');
  const bestUrl  = cssUrl || attrUrl || ownerUrl || this._duoMarkURL('#FFD34E', '#6F2DBD');

  if (imgEl) {
    imgEl.src = bestUrl;
    imgEl.alt = `${name} logo`;
  }
}




_setCTA(){
  const label = this.getAttribute('cta-label') || 'Make reservation';

  // 1) Atributul din HTML are prioritate; owner.json e fallback
  const hrefAttr  = (this.getAttribute('cta-href') || '').trim();
  const hrefOwner = (this._owner && typeof this._owner.reservation_url === 'string')
    ? this._owner.reservation_url.trim()
    : '';
  let href = hrefAttr || hrefOwner || '#';

  // 2) Respectă BASE_URL (ex. când deployezi sub /repo/)
  const base = (import.meta?.env?.BASE_URL || '/');
  if (href.startsWith('/') && base !== '/') {
    href = base.replace(/\/+$/, '/') + href.replace(/^\/+/, '');
  }

  // 3) Aplică pe ambele CTA (desktop + drawer)
  this.shadowRoot.querySelectorAll('.cta').forEach(a => {
    a.textContent = label;
    a.setAttribute('href', href);

    if (/^https?:\/\//i.test(href)) {
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener');
    } else {
      a.removeAttribute('target');
      a.removeAttribute('rel');
    }
  });
}

_renderLinks(){
  const raw = this.getAttribute('links');
  let links = [];

  // 1) încearcă să parsezi normal
  if (raw) {
    try {
      links = JSON.parse(raw);
    } catch (e) {
      // 2) fallback: normalizează ghilimelele strâmbe sau HTML-escaped
      const normalized = raw
        .replaceAll('&quot;', '"')
        .replace(/[“”]/g, '"')
        .replace(/[’]/g, "'");
      try { links = JSON.parse(normalized); }
      catch(err) {
        console.warn('[top-bar] links attribute JSON invalid:', raw);
        links = [];
      }
    }
  }

  // 3) populează ambele liste (desktop + mobile)
  const path = typeof window !== 'undefined' ? window.location.pathname : '/';
  this.shadowRoot.querySelectorAll('.nav-list').forEach(ul => {
    ul.innerHTML = '';
    links.forEach(l => {
      const li = document.createElement('li');
      const a  = document.createElement('a');
      a.className = 'nav';
      a.textContent = l.label || '';
      a.setAttribute('href', l.href || '#');

      // highlight pagina curentă (doar pentru path, nu hash)
      try {
        const hrefPath = new URL(a.href, window.location.origin).pathname;
        if (hrefPath === path && !/#/.test(l.href || '')) a.setAttribute('aria-current', 'page');
      } catch {}

      // link extern → deschide în tab nou
      if (/^https?:\/\//i.test(l.href || '')) {
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener');
      }

      li.appendChild(a);
      ul.appendChild(li);
    });
  });
}





  _wireMobile(){
    const btn = this.shadowRoot.querySelector('button.menu');
    const drawer = this.shadowRoot.getElementById('drawer');
    if (!btn || !drawer) return;
    const close = () => { drawer.setAttribute('hidden',''); drawer.removeAttribute('open'); btn.setAttribute('aria-expanded','false'); };
    btn.addEventListener('click', () => {
      const willOpen = drawer.hasAttribute('hidden');
      drawer.toggleAttribute('hidden');
      btn.setAttribute('aria-expanded', String(willOpen));
      if (willOpen) drawer.setAttribute('open',''); else drawer.removeAttribute('open');
    });
    drawer.addEventListener('click', e => { if (e.target && e.target.matches('a')) close(); });
    this.shadowRoot.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  }

  _onScroll(){
    const y = window.scrollY || document.documentElement.scrollTop || 0;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    this.classList.toggle('shrink', y > 40 && !reduced);
  }

  // === Daypart helpers ===
  _computeDaypart(d = new Date()){ const h = d.getHours(); if (h < 13) return 'am'; if (h >= 18) return 'pm'; return 'mid'; }
  _applyDaypart(dp){ const b = document.body; b.classList.remove('day-am','day-mid','day-pm'); b.classList.add(`day-${dp}`); }
  _scheduleDaypartTick(){
    const now = new Date(); const h = now.getHours();
    const nextHour = (h < 13) ? 13 : (h < 18 ? 18 : 24);
    const target = new Date(now); target.setHours(nextHour,0,0,0);
    const ms = Math.max(30000, target - now);
    setTimeout(() => { this._applyDaypart(this._computeDaypart()); this._scheduleDaypartTick(); }, ms);
  }

  // === Fallback split logo (galben/mov) ===
  _duoMarkURL(yellow = '#FFD34E', purple = '#6F2DBD'){
    const svg = `
    <svg xmlns='http://www.w3.org/2000/svg' width='256' height='256' viewBox='0 0 256 256'>
      <rect x='8' y='8' width='240' height='240' rx='28' ry='28' fill='none'/>
      <path d='M76 128c0-46 36-84 80-84 10 0 18 2 22 3 0 0-14 8-14 28s14 28 14 28c-4 1-12 3-22 3-30 0-54 24-54 54s24 54 54 54c10 0 18-2 22-3 0 0-14-8-14-28s14-28 14-28c-4-1-12-3-22-3-44 0-80-38-80-84z' fill='${yellow}'/>
      <g transform='scale(-1,1) translate(-256,0)'>
        <path d='M76 128c0-46 36-84 80-84 10 0 18 2 22 3 0 0-14 8-14 28s14 28 14 28c-4 1-12 3-22 3-30 0-54 24-54 54s24 54 54 54c10 0 18-2 22-3 0 0-14-8-14-28s14-28 14-28c-4-1-12-3-22-3-44 0-80-38-80-84z' fill='${purple}'/>
      </g>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }
}

customElements.define('top-bar', TopBar);
