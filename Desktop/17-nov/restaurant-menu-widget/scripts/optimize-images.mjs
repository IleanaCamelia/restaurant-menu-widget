// Node >=18
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import sharp from "sharp";
import { globby } from "globby";


const INBOX = "src/media/inbox";
const OUT = "public/media/optimized";
const CACHE_FILE = ".cache/image-manifest.json";

const WIDTHS = [2400, 1600, 1024, 768, 480];
const QUALITY = { avif: 50, webp: 70, jpeg: 72, png: 80 };
const GENERATE_FALLBACK_JPEG = true;
const PNG_STRATEGY = "keep-optimized"; // "keep-optimized" | "convert"
const INCLUDE_SVG = false; // svg îl tratezi separat cu SVGO

const validExt = [".jpg", ".jpeg", ".png", ".webp", ".avif", ".tif", ".tiff", ".svg"];
const isIncremental = process.argv.includes("--incremental");

const ensureDir = d => fsp.mkdir(d, { recursive: true });
const loadCache = async () => { try { return JSON.parse(await fsp.readFile(CACHE_FILE, "utf8")); } catch { return {}; } };
const saveCache = async data => { await ensureDir(path.dirname(CACHE_FILE)); await fsp.writeFile(CACHE_FILE, JSON.stringify(data, null, 2)); };
const hashFile = async (file) => crypto.createHash("sha1").update(await fsp.readFile(file)).digest("hex");

(async () => {
  await ensureDir(OUT);
  const cache = await loadCache();
  const files = await globby([`${INBOX}/**/*`], { onlyFiles: true });

  for (const abs of files) {
    const ext = path.extname(abs).toLowerCase();
    if (!validExt.includes(ext)) continue;
    if (ext === ".svg" && !INCLUDE_SVG) continue; // svgo separat

    const rel = path.relative(INBOX, abs);
    const base = path.parse(rel).name;
    const outDir = path.join(OUT, path.dirname(rel));
    await ensureDir(outDir);

    const stat = await fsp.stat(abs);
    const sig = `${stat.size}-${stat.mtimeMs}-${await hashFile(abs)}`;
    const cKey = path.join(path.dirname(rel), base);
    if (isIncremental && cache[cKey] === sig) continue;

    const baseSharp = sharp(abs, { failOn: "none" }).withMetadata({ icc: undefined });

    const meta = await baseSharp.metadata();
    const isPNG = (ext === ".png") || meta.format === "png";

    for (const w of WIDTHS) {
      const r = baseSharp.clone().resize({ width: w, withoutEnlargement: true });

      await r.clone().avif({ quality: QUALITY.avif, chromaSubsampling: "4:2:0" })
        .toFile(path.join(outDir, `${base}@${w}.avif`));

      await r.clone().webp({ quality: QUALITY.webp })
        .toFile(path.join(outDir, `${base}@${w}.webp`));

      if (GENERATE_FALLBACK_JPEG) {
        const hasAlpha = Boolean(meta.hasAlpha);
        if (hasAlpha && !isPNG) {
          await r.clone().png({ quality: QUALITY.png, compressionLevel: 9 })
            .toFile(path.join(outDir, `${base}@${w}.png`));
        } else {
          await r.clone().jpeg({ quality: QUALITY.jpeg, mozjpeg: true })
            .toFile(path.join(outDir, `${base}@${w}.jpg`));
        }
      }
    }

    const fullOut = path.join(outDir, `${base}.full`);
    if (isPNG && PNG_STRATEGY === "keep-optimized") {
      await baseSharp.clone().png({ quality: QUALITY.png, compressionLevel: 9 }).toFile(`${fullOut}.png`);
    } else {
      await baseSharp.clone().jpeg({ quality: QUALITY.jpeg, mozjpeg: true }).toFile(`${fullOut}.jpg`);
    }

    cache[cKey] = sig;
  }

  await saveCache(cache);
  console.log("✔ Imagini optimizate în", OUT);
})().catch(e => { console.error(e?.message || e); process.exit(1); });
