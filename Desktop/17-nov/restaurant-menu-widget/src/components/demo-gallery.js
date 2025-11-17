// src/components/demo-gallery.js
const TPL = document.createElement('template')
TPL.innerHTML = `
  <style>
    :host {
      display: block;
      max-width: 75rem; /* 1200px */
      margin: 1.5rem auto; /* 24px */
      padding: 0 1rem; /* 16px */
      font-family: ui-sans-serif, system-ui;
    }

    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(13.75rem, 1fr)); /* 220px */
      gap: 1rem; /* 16px */
    }

    .card {
      border: 0.0625rem solid #e5e7eb; /* 1px */
      border-radius: 0.75rem; /* 12px */
      overflow: hidden;
      background: #ffffff;
      text-decoration: none;
      color: inherit;
    }

    .thumb {
      width: 100%;
      height: 10rem; /* 160px */
      object-fit: cover;
      background: #f3f4f6;
      display: block;
    }

    .title {
      padding: 0.625rem 0.75rem; /* 10px 12px */
      font-weight: 700;
    }
  </style>

  <section>
    <h2>MenuFlow – Demo layouts</h2>
    <div class="grid"></div>
  </section>
`

// ——— Auto-translate helper (client-side) ———
const TRANSLATE_ENDPOINT = '/api/translate' // ← schimbă cu endpoint-ul tău

function loadCache() {
  try { return JSON.parse(localStorage.getItem('tr-cache-v1') || '{}') } catch { return {} }
}
function saveCache(c) {
  try { localStorage.setItem('tr-cache-v1', JSON.stringify(c)) } catch {}
}

async function translateMany(texts, to) {
  const cache = loadCache()
  const out = new Array(texts.length)
  const missing = []
  const missIdx = []

  for (let i = 0; i < texts.length; i++) {
    const t = texts[i] ?? ''
    const key = `${to}::${t}`
    if (cache[key]) {
      out[i] = cache[key]
    } else {
      missing.push(t)
      missIdx.push(i)
    }
  }

  if (missing.length) {
    try {
      // apel batch — tu implementezi serverul
      const res = await fetch(TRANSLATE_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texts: missing, to })
      })
      if (res.ok) {
        const payload = await res.json()
        const arr = Array.isArray(payload?.translations) ? payload.translations : []
        for (let j = 0; j < missIdx.length; j++) {
          const i = missIdx[j]
          const translated = arr[j] ?? texts[i] // fallback 1: dacă lipsește poziția
          out[i] = translated || texts[i]       // fallback 2: text original
          cache[`${to}::${texts[i]}`] = out[i]
        }
        saveCache(cache)
      } else {
        // fallback: nimic de la server → păstrăm originale
        for (const i of missIdx) out[i] = texts[i]
      }
    } catch {
      for (const i of missIdx) out[i] = texts[i]
    }
  }

  return out
}

function isLangObj(x) {
  return x && typeof x === 'object' && Object.values(x).every(v => typeof v === 'string')
}

class DemoGallery extends HTMLElement{
  constructor(){
    super()
    this.attachShadow({mode:'open'}).appendChild(TPL.content.cloneNode(true))
    this.lang = 'en'
    this._data = []
    this._onLangChange = (e) => {
      const next = (e?.detail?.lang || '').toLowerCase()
      if (next && next !== this.lang) {
        this.lang = next
        this.render()
      }
    }
  }

  connectedCallback(){
    document.addEventListener('i18n:change', this._onLangChange)
    this.lang = (this.getAttribute('lang') || (navigator.language || 'en').slice(0,2)).toLowerCase()
    this.load()
  }
  disconnectedCallback(){
    document.removeEventListener('i18n:change', this._onLangChange)
  }

  async load(){
    try {
      const res = await fetch('/data/gallery.json', { cache: 'no-store' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      this._data = await res.json() || []
      await this.render()
    } catch (e) {
      console.warn('[demo-gallery] Failed to load gallery.json', e)
      const grid = this.shadowRoot.querySelector('.grid')
      grid.innerHTML = '<p>No demos available.</p>'
    }
  }

  async render(){
    const grid = this.shadowRoot.querySelector('.grid')
    grid.innerHTML = ''

    if (!Array.isArray(this._data) || !this._data.length) {
      grid.innerHTML = '<p>No demos available.</p>'
      return
    }

    // 1) pregătim titlurile: dacă sunt obiecte pe limbi, le folosim direct; altfel, le traducem
    const titles = this._data.map(it => {
      const t = it?.title
      if (isLangObj(t)) return t[this.lang] || t.en || Object.values(t)[0] || ''
      return String(t ?? '')
    })

    const needTranslateIdx = []
    const needTranslateTexts = []
    for (let i = 0; i < this._data.length; i++) {
      if (!isLangObj(this._data[i]?.title)) {
        needTranslateIdx.push(i)
        needTranslateTexts.push(titles[i])
      }
    }

    let translated = []
    if (needTranslateTexts.length && this.lang !== 'en') {
      translated = await translateMany(needTranslateTexts, this.lang)
    }

    // 2) randăm
    let tCursor = 0
    for (let i = 0; i < this._data.length; i++) {
      const it = this._data[i]
      let title = titles[i]
      if (!isLangObj(it?.title) && this.lang !== 'en') {
        title = translated[tCursor] ?? title
        tCursor++
      }

      const a = document.createElement('a')
      a.className = 'card'
      a.href = it.image
      a.target = '_blank'

      const img = document.createElement('img')
      img.className = 'thumb'
      img.alt = title
      img.src = it.image
      a.appendChild(img)

      const div = document.createElement('div')
      div.className = 'title'
      div.textContent = title
      a.appendChild(div)

      grid.appendChild(a)
    }
  }
}

customElements.define('demo-gallery', DemoGallery)
