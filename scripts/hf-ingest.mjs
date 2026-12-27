import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { chromium } from "playwright";
import { uploadFile } from "@huggingface/hub";

const {
  ITEM_ID,
  SLUG,
  SOURCE_URL,
  SEASON = "",
  EPISODE = "",
  HF_REPO,
  HF_FOLDER = "",
  HF_TOKEN,
} = process.env;

if (!HF_TOKEN) throw new Error("Falta el secret HF_TOKEN");
if (!HF_REPO) throw new Error("Falta hf_repo");
if (!SOURCE_URL) throw new Error("Falta source_url");

const tmpDir = path.resolve("tmp_downloads");
fs.mkdirSync(tmpDir, { recursive: true });

function safeSlug(str) {
  return String(str || "video")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function guessExtFromUrl(url, fallback = ".mp4") {
  try {
    const ext = path.extname(new URL(url).pathname).toLowerCase();
    if ([".mp4", ".mkv", ".webm", ".m4v", ".mov"].includes(ext)) return ext;
  } catch {}
  return fallback;
}

async function downloadDirect(url, baseName) {
  const res = await fetch(url, { redirect: "follow" });
  const contentType = res.headers.get("content-type") || "";
  if (!res.ok || contentType.includes("text/html") || !res.body) {
    return null;
  }

  const ext =
    contentType.includes("webm") ? ".webm" : guessExtFromUrl(url, ".mp4");
  const outPath = path.join(tmpDir, `${baseName}${ext}`);

  await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(outPath));

  const { size } = fs.statSync(outPath);
  if (size < 1024 * 200) {
    fs.unlinkSync(outPath);
    return null;
  }
  return outPath;
}

async function downloadViaBrowser(url, baseName) {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ acceptDownloads: true });

  context.on("page", async (page) => {
    try {
      if (page.url() !== "about:blank") {
        await page.close();
      } else {
        page.once("framenavigated", () => page.close().catch(() => {}));
      }
    } catch {}
  });

  const page = await context.newPage();
  let downloadedPath = null;

  page.on("download", async (download) => {
    const suggested = download.suggestedFilename() || "";
    const ext = path.extname(suggested).toLowerCase() || ".mp4";
    const target = path.join(tmpDir, `${baseName}${ext}`);
    await download.saveAs(target);
    downloadedPath = target;
  });

  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForTimeout(8000);

    const selectors = [
      'a[download]',
      'button:has-text("Download")',
      'button:has-text("Descargar")',
      'a:has-text("Download")',
      'a:has-text("Descargar")',
    ];

    for (let attempt = 0; attempt < 4 && !downloadedPath; attempt++) {
      for (const sel of selectors) {
        const loc = page.locator(sel).first();
        if (await loc.count()) {
          await loc.click({ timeout: 3000 }).catch(() => {});
          await page.waitForTimeout(2500);
        }
      }
    }

    const deadline = Date.now() + 25000;
    while (!downloadedPath && Date.now() < deadline) {
      await page.waitForTimeout(1000);
    }
  } finally {
    await browser.close();
  }

  return downloadedPath;
}

function updateCatalogJson(hfUrl) {
  const catalogPath = path.resolve("catalog.json");
  if (!fs.existsSync(catalogPath)) {
    throw new Error("No se encontró catalog.json");
  }

  const raw = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
  const items = Array.isArray(raw) ? raw : raw.items;
  if (!Array.isArray(items)) {
    throw new Error("Estructura inválida en catalog.json");
  }

  const item = items.find((i) => i.id === ITEM_ID);
  if (!item) {
    throw new Error(`No se encontró item_id "${ITEM_ID}" en catalog.json`);
  }

  const sNum = Number(SEASON);
  const eNum = Number(EPISODE);

  if (Array.isArray(item.seasons) && sNum > 0 && eNum > 0) {
    const seasonObj = item.seasons.find((s) => Number(s.season) === sNum);
    const epObj = seasonObj?.episodes?.[eNum - 1];
    if (!epObj) {
      throw new Error(`No se encontró T${sNum}E${eNum} en "${ITEM_ID}"`);
    }
    epObj.hfUrl = hfUrl;
  } else {
    item.hfUrl = hfUrl;
  }

  fs.writeFileSync(catalogPath, JSON.stringify(raw, null, 2) + "\n", "utf8");
}

async function main() {
  const baseName = safeSlug(SLUG || ITEM_ID);
  let filePath = await downloadDirect(SOURCE_URL, baseName);

  if (!filePath) {
    filePath = await downloadViaBrowser(SOURCE_URL, baseName);
  }

  if (!filePath || !fs.existsSync(filePath)) {
    throw new Error("No se pudo obtener una descarga directa desde SOURCE_URL");
  }

  const fileName = path.basename(filePath);
  const cleanFolder = HF_FOLDER.replace(/^\/+|\/+$/g, "");
  const repoPath = cleanFolder ? `${cleanFolder}/${fileName}` : fileName;

  await uploadFile({
    repo: { type: "dataset", name: HF_REPO },
    accessToken: HF_TOKEN,
    file: {
      path: repoPath,
      content: fs.createReadStream(filePath),
    },
    commitTitle: `Upload ${fileName}`,
  });

  const hfUrl = `https://huggingface.co/datasets/${HF_REPO}/resolve/main/${repoPath}`;
  updateCatalogJson(hfUrl);
  console.log("Subido correctamente:", hfUrl);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
