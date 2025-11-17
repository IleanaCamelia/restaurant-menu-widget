const TPL = document.createElement('template')
TPL.innerHTML = `
  <style>
    :host {
      --ft-bg: #1f1a17;
      --ft-fg: #f8f7f5;
      --ft-link: #d9b486;
      --ft-border: #2a2421;

      display: block;
      background: var(--ft-bg);
      color: var(--ft-fg);
      font-family: ui-sans-serif, system-ui;
      border-top: 0.0625rem solid var(--ft-border); /* 1px */
    }

    .wrap {
      max-width: 75rem; /* 1200px */
      margin: 0 auto;
      padding: 1.5rem 1rem; /* 24px 16px */
      display: grid;
      gap: 1rem; /* 16px */
      grid-template-columns: repeat(auto-fit, minmax(13.75rem, 1fr)); /* 220px */
    }

    a {
      color: var(--ft-link);
      text-decoration: none;
    }

    a:hover {
      text-decoration: underline;
    }

    .brand {
      font-weight: 800;
      font-size: 1.125rem; /* 18px */
      margin-bottom: 0.5rem; /* 8px */
    }

    .muted {
      color: #b8b1ac;
      font-size: 0.875rem; /* 14px */
    }

    .col ul {
      list-style: none;
      padding: 0;
      margin: 0;
      display: grid;
      gap: 0.5rem; /* 8px */
    }

    .bottom {
      border-top: 0.0625rem solid var(--ft-border); /* 1px */
      margin-top: 0.5rem; /* 8px */
      padding: 0.75rem 1rem; /* 12px 16px */
      display: flex;
      justify-content: space-between;
      font-size: 0.75rem; /* 12px */
      color: #b8b1ac;
    }
  </style>

  <footer>
    <div class="wrap">
      <div class="col">
        <div class="brand">MenuFlow</div>
        <div class="muted">Editable restaurant menus. Build once, use anywhere.</div>
      </div>
      <div class="col">
        <strong>Contact</strong>
        <ul>
          <li>📞 <a class="phone" href="#"></a></li>
          <li>✉️ <a class="email" href="#"></a></li>
          <li>📍 <span class="address"></span></li>
        </ul>
      </div>
      <div class="col">
        <strong>Links</strong>
        <ul>
          <li>🌐 <a class="website" href="#" target="_blank">Website</a></li>
          <li>📸 <a class="ig" href="#" target="_blank">Instagram</a></li>
          <li>📘 <a class="fb" href="#" target="_blank">Facebook</a></li>
          <li>💼 <a class="li" href="#" target="_blank">LinkedIn</a></li>
        </ul>
      </div>
      <div class="col">
        <strong>Reservation</strong>
        <ul>
          <li>🗓️ <a class="reserve" href="#" target="_blank">Make a reservation</a></li>
        </ul>
      </div>
    </div>
    <div class="bottom">
      <span class="copy"></span>
      <span>Powered by MenuFlow</span>
    </div>
  </footer>
`

class SiteFooter extends HTMLElement {
  async connectedCallback(){
    this.attachShadow({mode:'open'}).appendChild(TPL.content.cloneNode(true))
    const year = new Date().getFullYear()
    this.shadowRoot.querySelector('.copy').textContent = `© ${year} MenuFlow. All rights reserved.`

    let owner = null
    try { owner = await fetch('/config/owner.json').then(r=>r.json()) } catch(e) {}
    if (!owner) return

    this.shadowRoot.querySelector('.brand').textContent = owner.brand || 'MenuFlow'
    const phone = this.shadowRoot.querySelector('.phone')
    phone.textContent = owner.phone || ''
    phone.href = owner.phone ? `tel:${owner.phone}` : '#'

    const email = this.shadowRoot.querySelector('.email')
    email.textContent = owner.email || ''
    email.href = owner.email ? `mailto:${owner.email}` : '#'

    this.shadowRoot.querySelector('.address').textContent = owner.address || ''
    const website = this.shadowRoot.querySelector('.website')
    website.href = owner.website || '#'
    website.textContent = owner.website?.replace(/^https?:\/\//,'') || 'Website'

    this.shadowRoot.querySelector('.reserve').href = owner.reservation_url || '#'
    this.shadowRoot.querySelector('.ig').href = owner.social?.instagram || '#'
    this.shadowRoot.querySelector('.fb').href = owner.social?.facebook || '#'
    this.shadowRoot.querySelector('.li').href = owner.social?.linkedin || '#'
  }
}
customElements.define('site-footer', SiteFooter)
