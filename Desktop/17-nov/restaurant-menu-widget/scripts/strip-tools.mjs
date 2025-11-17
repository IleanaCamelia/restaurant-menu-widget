import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const target = path.join(process.cwd(), "dist", "tools");

try {
  if (fs.existsSync(target)) {
    fs.rmSync(target, { recursive: true, force: true });
    console.log("[postbuild] ✅ Removed dist/tools");
  } else {
    console.log("[postbuild] ℹ️ dist/tools not found (ok)");
  }
} catch (e) {
  console.warn("[postbuild] ⚠️ Could not remove dist/tools:", e.message);
}
