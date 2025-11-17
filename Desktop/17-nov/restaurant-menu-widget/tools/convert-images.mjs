// tools/convert-images.mjs
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const RAW_DIR = "public/images/raw";
const OUT_DIR = "public/images";
const SIZES = [320, 640, 1280];   // poți schimba
const EXT_OK = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif"]);

if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

const files = fs.readdirSync(RAW_DIR).filter(f => EXT_OK.has(path.extname(f).toLowerCase()));

for (const file of files) {
  const inPath = path.join(RAW_DIR, file);
  const ext = path.extname(file).toLowerCase();
  const base = path.basename(file, ext);

  const img = sharp(inPath).rotate(); // auto-orient

  // 1) Copiem și originalul în /public/images cu ACELAȘI NUME:
  fs.copyFileSync(inPath, path.join(OUT_DIR, file));

  // 2) LQIP (blur tiny) -> .txt cu data URL
  try {
    const lqipBuf = await img.clone().resize(24).jpeg({ quality: 35 }).toBuffer();
    const lqipTxt = `data:image/jpeg;base64,${lqipBuf.toString("base64")}`;
    fs.writeFileSync(path.join(OUT_DIR, `${base}.lqip.txt`), lqipTxt, "utf8");
  } catch (e) {
    console.warn("LQIP failed for", file, e.message);
  }

  // 3) Variante AVIF/WebP pe dimensiuni
  for (const w of SIZES) {
    await img.clone().resize(w).avif({ quality: 55 }).toFile(path.join(OUT_DIR, `${base}-${w}.avif`));
    await img.clone().resize(w).webp({ quality: 70 }).toFile(path.join(OUT_DIR, `${base}-${w}.webp`));
  }

  // 4) Fallback JPG la dimensiune mare
  await img.clone().resize(Math.max(...SIZES)).jpeg({ quality: 78 }).toFile(path.join(OUT_DIR, `${base}-fallback.jpg`));

  console.log("✔ processed", file);
}

console.log("\nDone. Folosește /images/<numele-lui>.* în HTML.");
