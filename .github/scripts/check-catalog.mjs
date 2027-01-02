import fs from "node:fs";
import nodemailer from "nodemailer";

const CATALOG_URL = process.env.CATALOG_URL;
const FORCE_EMAIL = (process.env.FORCE_EMAIL || "true").toLowerCase() === "true";
const TO_EMAIL = process.env.TO_EMAIL || "juradooscarg@gmail.com";
const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = Number(process.env.SMTP_PORT || 587);
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;

if (!CATALOG_URL) {
  throw new Error("Falta CATALOG_URL");
}

const URL_KEYS = new Set([
  "url",
  "hfUrl",
  "streamUrl",
  "fallbackUrl",
  "videoUrl",
  "embed",
  "cover",
  "poster",
  "backdrop",
]);

function isHttpUrl(val) {
  return typeof val === "string" && /^https?:\/\//i.test(val.trim());
}

function collectTargets(node, path = "root", currentId = "general", currentEp = "-", out = []) {
  if (!node || typeof node !== "object") return out;

  if (Array.isArray(node)) {
    node.forEach((item, idx) => {
      const nextId = item?.id || item?.slug || item?.title || currentId;
      collectTargets(item, `${path}[${idx}]`, nextId, currentEp, out);
    });
    return out;
  }

  const nextId = node.id || node.slug || node.title || currentId;
  const epNum = node.episode ?? node.number ?? node.cap;
  const nextEp = epNum !== undefined ? `E${epNum}` : currentEp;

  for (const [key, val] of Object.entries(node)) {
    if (URL_KEYS.has(key) && isHttpUrl(val)) {
      out.push({
        id: String(nextId),
        episode: String(nextEp),
        field: key,
        path: `${path}.${key}`,
        url: val.trim(),
      });
    } else if (val && typeof val === "object") {
      const seasonNum = node.season ?? node.number;
      const epLabel =
        key === "episodes"
          ? nextEp
          : seasonNum !== undefined && key === "seasons"
          ? `T${seasonNum}`
          : nextEp;
      collectTargets(val, `${path}.${key}`, nextId, epLabel, out);
    }
  }

  return out;
}

async function checkUrl(url) {
  if (url.includes("mega.nz")) {
    return { status: "SKIP", kind: "mega", ok: true, reason: "Mega no soporta HEAD/GET directo" };
  }

  if (url.includes("youtube.com") || url.includes("youtu.be")) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const oembed = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`;
      const res = await fetch(oembed, { signal: controller.signal });
      return {
        status: res.status,
        kind: "youtube",
        ok: res.ok,
        error: res.ok ? "" : "Video privado, borrado o no embebible",
      };
    } catch (err) {
      return { status: "ERR", kind: "youtube", ok: false, error: err.message };
    } finally {
      clearTimeout(timer);
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    let res = await fetch(url, {
      method: "HEAD",
      headers: { Range: "bytes=0-1" },
      redirect: "follow",
      signal: controller.signal,
    });

    if (res.status === 405 || res.status === 403 || res.status === 400) {
      res = await fetch(url, {
        method: "GET",
        headers: { Range: "bytes=0-1" },
        redirect: "follow",
        signal: controller.signal,
      });
    }

    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    const looksLikeHtmlError = contentType.includes("text/html") && !url.includes(".html");

    return {
      status: res.status,
      kind: "direct",
      ok: res.ok && !looksLikeHtmlError,
      error: looksLikeHtmlError ? `Respondió HTML (${contentType})` : "",
    };
  } catch (err) {
    return { status: "ERR", kind: "direct", ok: false, error: err.message };
  } finally {
    clearTimeout(timer);
  }
}

const sep = CATALOG_URL.includes("?") ? "&" : "?";
const catalogRes = await fetch(`${CATALOG_URL}${sep}t=${Date.now()}`, { cache: "no-store" });
if (!catalogRes.ok) {
  throw new Error(`No se pudo descargar el catálogo: HTTP ${catalogRes.status}`);
}

const rawText = await catalogRes.text();
let catalogData;
try {
  catalogData = JSON.parse(rawText);
} catch {
  throw new Error("El catálogo descargado no es JSON válido (revisa si tiene llaves faltantes o bloques extra).");
}

const allTargets = collectTargets(catalogData);

// Deduplicar por URL para ahorrar tiempo, conservando primera aparición
const uniqueByUrl = new Map();
for (const t of allTargets) {
  if (!uniqueByUrl.has(t.url)) uniqueByUrl.set(t.url, t);
}
const targets = [...uniqueByUrl.values()];

const broken = [];
const skippedMega = [];
let checkedDirectOrYt = 0;

const concurrency = 8;
for (let i = 0; i < targets.length; i += concurrency) {
  const chunk = targets.slice(i, i + concurrency);
  const results = await Promise.all(
    chunk.map(async (t) => ({ t, r: await checkUrl(t.url) }))
  );

  for (const { t, r } of results) {
    if (r.kind === "mega") {
      skippedMega.push(t);
      continue;
    }
    checkedDirectOrYt++;
    if (!r.ok) {
      broken.push({ ...t, status: r.status, kind: r.kind, error: r.error || "" });
    }
  }
}

const report = {
  checkedAt: new Date().toISOString(),
  totalTargetsFound: allTargets.length,
  uniqueUrlsChecked: targets.length,
  checkedDirectOrYt,
  skippedMegaCount: skippedMega.length,
  brokenCount: broken.length,
  broken,
};

fs.writeFileSync("health-report.json", JSON.stringify(report, null, 2));
console.log(
  `Revisados: ${checkedDirectOrYt} (únicos: ${targets.length}, total encontrados: ${allTargets.length}, Mega omitidos: ${skippedMega.length}, fallidos: ${broken.length})`
);

if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
  throw new Error("Faltan variables SMTP (SMTP_HOST, SMTP_USER o SMTP_PASS)");
}

const hasBroken = broken.length > 0;
if (!hasBroken && !FORCE_EMAIL) {
  console.log("Sin caídas y FORCE_EMAIL=false; no se envía correo.");
  process.exit(0);
}

const rows = hasBroken
  ? broken
      .map(
        (b) =>
          `<li><b>${b.id}</b> (${b.episode}) [${b.field}/${b.kind}] → <b>${b.status}</b> ${b.error} — <code>${b.url}</code></li>`
      )
      .join("\n")
  : "<li>✅ Todos los enlaces directos/YouTube revisados respondieron bien.</li>";

const transporter = nodemailer.createTransport({
  host: SMTP_HOST,
  port: SMTP_PORT,
  secure: SMTP_PORT === 465,
  auth: { user: SMTP_USER, pass: SMTP_PASS },
});

await transporter.verify();

const info = await transporter.sendMail({
  from: `"StreamSV Monitor" <${SMTP_USER}>`,
  to: TO_EMAIL,
  subject: hasBroken
    ? `[StreamSV] ${broken.length} enlace(s) caído(s)`
    : `[StreamSV] OK (${checkedDirectOrYt} revisados, ${skippedMega.length} Mega omitidos)`,
  html: `
    <h3>${hasBroken ? "Reporte de enlaces caídos" : "Reporte de catálogo: Sin caídas"}</h3>
    <p>
      Revisados (directos/YT): <b>${checkedDirectOrYt}</b> |
      URLs únicas: <b>${targets.length}</b> |
      Mega omitidos: <b>${skippedMega.length}</b> |
      Fallidos: <b>${broken.length}</b>
    </p>
    <ul>${rows}</ul>
  `,
});

console.log(`Correo enviado a ${TO_EMAIL}. messageId=${info.messageId}`);
