import fs from "node:fs";
import nodemailer from "nodemailer";

const CATALOG_URL = process.env.CATALOG_URL;
const TO_EMAIL = process.env.TO_EMAIL || "juradooscarg@gmail.com";
const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = Number(process.env.SMTP_PORT || 587);
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;
const FORCE_EMAIL = process.env.FORCE_EMAIL === "true";

if (!CATALOG_URL) {
  throw new Error("Falta CATALOG_URL");
}

async function checkDirectUrl(url) {
  if (!url || typeof url !== "string") return null;
  if (
    url.includes("mega.nz") ||
    url.includes("youtube.com") ||
    url.includes("youtu.be")
  ) {
    return { skipped: true, reason: "externo/embed" };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);

  try {
    let res = await fetch(url, {
      method: "HEAD",
      headers: { Range: "bytes=0-1" },
      signal: controller.signal,
    });
    if (res.status === 405 || res.status === 403) {
      res = await fetch(url, {
        method: "GET",
        headers: { Range: "bytes=0-1" },
        signal: controller.signal,
      });
    }
    return { skipped: false, ok: res.ok, status: res.status };
  } catch (err) {
    return { skipped: false, ok: false, status: "ERR", error: err.message };
  } finally {
    clearTimeout(timer);
  }
}

function collectTargets(data) {
  const items = Array.isArray(data) ? data : data.items || data.catalog || [];
  const targets = [];

  for (const title of items) {
    const baseId = title.id || title.slug || title.title || "sin-id";
    const directFields = ["hfUrl", "streamUrl", "fallbackUrl", "poster", "cover"];

    for (const field of directFields) {
      if (title[field]) {
        targets.push({ id: baseId, episode: "general", field, url: title[field] });
      }
    }

    if (Array.isArray(title.seasons)) {
      for (const season of title.seasons) {
        const sNum = season.season ?? season.number ?? "?";
        for (const ep of season.episodes || []) {
          const eNum = ep.episode ?? ep.number ?? "?";
          for (const field of ["hfUrl", "streamUrl", "fallbackUrl", "url"]) {
            if (ep[field]) {
              targets.push({
                id: baseId,
                episode: `T${sNum}E${eNum}`,
                field,
                url: ep[field],
              });
            }
          }
        }
      }
    }
  }
  return targets;
}

const res = await fetch(`${CATALOG_URL}?t=${Date.now()}`, { cache: "no-store" });
if (!res.ok) {
  throw new Error(`No se pudo descargar el catálogo: HTTP ${res.status}`);
}

const catalogData = await res.json();
const targets = collectTargets(catalogData);
const broken = [];

const concurrency = 8;
for (let i = 0; i < targets.length; i += concurrency) {
  const chunk = targets.slice(i, i + concurrency);
  const results = await Promise.all(
    chunk.map(async (t) => ({ t, r: await checkDirectUrl(t.url) }))
  );
  for (const { t, r } of results) {
    if (r && !r.skipped && !r.ok) {
      broken.push({ ...t, status: r.status, error: r.error || "" });
    }
  }
}

fs.writeFileSync(
  "health-report.json",
  JSON.stringify(
    { checkedAt: new Date().toISOString(), total: targets.length, broken },
    null,
    2
  )
);

if (broken.length === 0 && !FORCE_EMAIL) {
  console.log(`Todo OK (${targets.length} enlaces revisados).`);
  process.exit(0);
}

if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
  throw new Error("Faltan variables SMTP (SMTP_HOST, SMTP_USER o SMTP_PASS)");
}

const rows =
  broken.length === 0
    ? "<li>Sin enlaces caídos (prueba forzada).</li>"
    : broken
        .map(
          (b) =>
            `<li><b>${b.id}</b> (${b.episode}) [${b.field}] → ${b.status} ${b.error} — <code>${b.url}</code></li>`
        )
        .join("\n");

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
  subject:
    broken.length === 0
      ? `[StreamSV] Prueba OK (${targets.length} enlaces revisados)`
      : `[StreamSV] ${broken.length} enlace(s) caído(s) detectado(s)`,
  html: `
    <h3>Reporte de enlaces</h3>
    <p>Total revisados: ${targets.length} | Fallidos: ${broken.length}</p>
    <ul>${rows}</ul>
  `,
});

console.log(`Correo enviado a ${TO_EMAIL}. messageId=${info.messageId}`);
