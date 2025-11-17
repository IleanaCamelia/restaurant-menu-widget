// Node >=18, necesită ffmpeg + ffprobe în PATH
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { globby } from "globby";


const INBOX = "src/media/video_inbox";
const OUT = "public/media/video";
const CACHE_FILE = ".cache/video-manifest.json";

const HEIGHTS = [1080, 720, 480];
const MP4 = { codec: "libx264", crf: 22, preset: "medium", audioBitrate: "128k" };
const WEBM = { codec: "libvpx-vp9", crf: 32, speed: 4, audioBitrate: "128k" };
const GENERATE_HLS = process.argv.includes("--hls");
const isIncremental = process.argv.includes("--incremental");
const validExt = [".mp4", ".mov", ".mkv", ".webm"];

const ensureDir = d => fsp.mkdir(d, { recursive: true });
const loadCache = async () => { try { return JSON.parse(await fsp.readFile(CACHE_FILE, "utf8")); } catch { return {}; } };
const saveCache = async data => { await ensureDir(path.dirname(CACHE_FILE)); await fsp.writeFile(CACHE_FILE, JSON.stringify(data, null, 2)); };
const hashFile = async (file) => crypto.createHash("sha1").update(await fsp.readFile(file)).digest("hex");

function run(cmd, args, opts={}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["ignore","pipe","pipe"], ...opts });
    let err = "";
    p.stderr.on("data", d => err += d.toString());
    p.on("error", reject);
    p.on("close", code => code === 0 ? resolve() : reject(new Error(`${cmd} exited ${code}\n${err}`)));
  });
}

async function probeDuration(input) {
  const args = ["-v","error","-show_entries","format=duration","-of","default=noprint_wrappers=1:nokey=1", input];
  let out = "";
  const p = spawn("ffprobe", args);
  for await (const chunk of p.stdout) out += chunk.toString();
  return new Promise((resolve) => p.on("close", () => resolve(parseFloat(out.trim()) || null)));
}

const scaleFilter = (h) => `scale=-2:${h}:flags=lanczos,format=yuv420p`;

async function transcodeMP4(input, outFile, h) {
  await run("ffmpeg", ["-y","-i",input,"-vf",scaleFilter(h),"-c:v",MP4.codec,"-preset",MP4.preset,"-crf",String(MP4.crf),"-movflags","+faststart","-c:a","aac","-b:a",MP4.audioBitrate,outFile]);
}
async function transcodeVP9(input, outFile, h) {
  await run("ffmpeg", ["-y","-i",input,"-vf",scaleFilter(h),"-c:v",WEBM.codec,"-crf",String(WEBM.crf),"-b:v","0","-row-mt","1","-tile-columns","2","-frame-parallel","1","-speed",String(WEBM.speed),"-c:a","libopus","-b:a",WEBM.audioBitrate,outFile]);
}
async function generatePoster(input, outJpg, durationSec) {
  const t = durationSec && durationSec>0 ? Math.max(0.5, durationSec*0.25) : 1.0;
  await run("ffmpeg", ["-y","-ss",String(t),"-i",input,"-frames:v","1","-vf","scale=-2:720:flags=lanczos","-q:v","3",outJpg]);
}
async function transcodeHLS(input, outDir, base) {
  await ensureDir(outDir);
  for (const h of HEIGHTS) {
    await run("ffmpeg", [
      "-y","-i",input,
      "-vf",scaleFilter(h),
      "-c:v",MP4.codec,"-crf",String(MP4.crf),"-preset",MP4.preset,
      "-c:a","aac","-b:a",MP4.audioBitrate,
      "-hls_time","4","-hls_playlist_type","vod",
      "-hls_segment_filename", path.join(outDir, `${base}_${h}_%03d.ts`),
      path.join(outDir, `${base}_${h}.m3u8`)
    ]);
  }
  const master = ["#EXTM3U", ...HEIGHTS.map(h => `#EXT-X-STREAM-INF:BANDWIDTH=${h*1200},RESOLUTION=${Math.round(h*16/9)}x${h}\n${base}_${h}.m3u8`)].join("\n");
  await fsp.writeFile(path.join(outDir, "master.m3u8"), master);
}

(async () => {
  try { await run("ffmpeg", ["-version"]); await run("ffprobe", ["-version"]); }
  catch { console.error("❌ FFmpeg/FFprobe lipsesc din PATH."); process.exit(1); }

  await ensureDir(OUT);
  const cache = await loadCache();
  const files = await globby([`${INBOX}/**/*`], { onlyFiles: true });

  for (const abs of files) {
    const ext = path.extname(abs).toLowerCase();
    if (!validExt.includes(ext)) continue;

    const rel = path.relative(INBOX, abs);
    const base = path.parse(rel).name;
    const outDir = path.join(OUT, path.dirname(rel));
    await ensureDir(outDir);

    const st = await fsp.stat(abs);
    const sig = `${st.size}-${st.mtimeMs}-${await hashFile(abs)}`;
    const cKey = path.join(path.dirname(rel), base);
    if (isIncremental && cache[cKey] === sig) continue;

    const duration = await probeDuration(abs);

    for (const h of HEIGHTS) {
      await transcodeMP4(abs, path.join(outDir, `${base}_${h}.mp4`), h);
      await transcodeVP9(abs, path.join(outDir, `${base}_${h}.webm`), h);
    }
    await generatePoster(abs, path.join(outDir, `${base}_poster.jpg`), duration);

    if (GENERATE_HLS) {
      await transcodeHLS(abs, path.join(outDir, `${base}_hls`), base);
    }

    cache[cKey] = sig;
    console.log(`✔ Video: ${rel}`);
  }

  await saveCache(cache);
  console.log("✔ Video optimize: complet.");
})().catch(e => { console.error(e?.message || e); process.exit(1); });
