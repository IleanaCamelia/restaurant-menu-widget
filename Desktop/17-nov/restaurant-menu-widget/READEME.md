# Restaurant Menu Widget

Un widget JavaScript editabil, independent de platformă, pentru afișarea meniului unui restaurant pe orice site web.

## ⚡️ Ce este
- Cod pur JavaScript + Web Component (`<menu-app>`), izolat prin Shadow DOM.
- Conținutul (produse, secțiuni, imagini, prețuri) se află în `data/menu.json`.
- Tema (culori, stiluri) poate fi extinsă prin `config/theme.json`.
- Nu are nevoie de server / CMS. Se poate urca pe orice hosting static sau integrat într-un CMS existent.

---

## 🗂 Structura proiectului

restaurant-menu-widget/
├─ index.html
├─ vite.config.js
├─ /src
│ ├─ main.js
│ ├─ /components
│ │ └─ menu-app.js
│ └─ /styles
│ └─ widget.css
├─ /data
│ └─ menu.json
├─ /config
│ └─ theme.json
└─ /public/assets/images/
├─ placeholder.jpg
├─ espresso.jpg
├─ cappuccino.jpg
├─ burger.jpg
└─ ...

## Image Credits

Some of the images used in this project come from free stock photo sources:

- [Pixabay](https://pixabay.com)
- [Pexels](https://www.pexels.com)
- [Unsplash](https://unsplash.com)

All images are used in accordance with their respective licenses.
## Optimizare imagini (pentru site-ul de meniuri)

Imaginile sunt optimizate automat pentru web (resize + conversie în WebP) pentru viteză și SEO. Avem două opțiuni: **Bash + ImageMagick** (fără Node) sau **Node.js + Sharp** (pipeline npm).

### Structura recomandată

---

### Opțiunea A: Bash + ImageMagick

1) Instalează ImageMagick:
```bash
# macOS
brew install imagemagick
#!/bin/bash
set -e

SRC_DIR="${1:-images_raw}"
OUT_DIR="${2:-images_optimized}"
QUALITY="${QUALITY:-80}"   # 0–100
WIDTH="${WIDTH:-1600}"     # lățime maximă px

mkdir -p "$OUT_DIR"

shopt -s nullglob
for img in "$SRC_DIR"/*.{jpg,jpeg,png,JPG,JPEG,PNG}; do
  filename="$(basename -- "$img")"
  base="${filename%.*}"
  echo "→ $img  ⇒  $OUT_DIR/$base.webp (q=$QUALITY, w=$WIDTH)"
  magick "$img" -resize "${WIDTH}x" -quality "$QUALITY" "$OUT_DIR/$base.webp"
done

echo "✔ Gata. Imaginile optimizate sunt în $OUT_DIR"
chmod +x scripts/convert-to-webp.sh
./scripts/convert-to-webp.sh images_raw images_optimized

# Cum schimb imaginile din categoriile meniului
1. Mergi la public/images/hero/.
2. Înlocuiește fișierele: drinks.webp, food.webp, desserts.webp (acceptă și .jpg).
3. Dacă ai alte nume, actualizează public/data/menu.json -> groups.*.image.
4. Salvează. Reîncarcă pagina. Dacă nu se vede, adaugă ?v=2 la finalul căii imaginii.

# Cum schimb textele / prețurile
- Editează public/data/menu.json (en/ro/es).

📁 Folder: public/assets/bg/

Acest folder conține imaginile de fundal folosite în site.

Pentru a înlocui imaginea de fundal a meniului:
1️⃣ Pregătiți imaginea în format .webp, dimensiune recomandată: 1920x1080.
2️⃣ Denumiți fișierul: menu-bg.webp
3️⃣ Înlocuiți fișierul existent din acest folder.
4️⃣ Reîmprospătați pagina (Ctrl + F5).

Nu schimbați numele fișierului — site-ul o va încărca automat.


Reguli simple pentru client (lipite în README)

Hero (imagine mare sus): 1600×600 px, JPG/WebP, < 300 KB, nume: hero-*.jpg/webp.

Tile/Thumb (căsuțele de categorie): 600×600 px, WebP, < 120 KB.

Galerie (mâncăruri): 1000×1000 px maxim, WebP, < 200 KB.

Să păstreze același nume de fișier ca în JSON (ex. assets/food/starters/pizza.webp) ca să nu atingă deloc codul sau JSON-ul.