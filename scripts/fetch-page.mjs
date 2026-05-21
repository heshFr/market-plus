#!/usr/bin/env node
/**
 * Render a JS-heavy page in headless Chromium and capture:
 *   • viewport + full-page screenshots (PNG)
 *   • rendered HTML (post-hydration)
 *   • extracted plain text
 *   • per-shot JSON when the page is Dribbble (best-effort)
 *   • downloaded thumbnails of every shot card
 *   • the shot's media (image/video) on a single-shot page
 *
 * Default save location is project-local: docs/inspirations/<slug>/<timestamp>/
 * so captures persist across runs and can be diffed/inspected later.
 */
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const PROJECT_ROOT = resolve(__dirname, "..");

function parseArgs(argv) {
  const args = { url: null, out: null, wait: 2500, scroll: 5, selector: null, thumbs: false, label: null };
  for (const a of argv.slice(2)) {
    if (a.startsWith("--out=")) args.out = a.slice(6);
    else if (a.startsWith("--wait=")) args.wait = Number(a.slice(7));
    else if (a.startsWith("--scroll=")) args.scroll = Number(a.slice(9));
    else if (a.startsWith("--selector=")) args.selector = a.slice(11);
    else if (a.startsWith("--label=")) args.label = a.slice(8);
    else if (a === "--thumbs") args.thumbs = true;
    else if (a === "--no-thumbs") args.thumbs = false;
    else if (!a.startsWith("--")) args.url = a;
  }
  return args;
}

function slugify(s) {
  return s.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 64);
}

function timestamp() {
  const d = new Date();
  const z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`;
}

function defaultOutDir(url, label) {
  const u = new URL(url);
  const host = u.hostname.replace(/^www\./, "");
  const folder = label ? slugify(label) : `${slugify(host)}${slugify(u.pathname) ? `-${slugify(u.pathname)}` : ""}`;
  return join(PROJECT_ROOT, "docs", "inspirations", folder, timestamp());
}

async function autoScroll(page, passes) {
  for (let i = 0; i < passes; i++) {
    await page.evaluate(async () => {
      await new Promise((res) => {
        let total = 0;
        const step = 800;
        const id = setInterval(() => {
          window.scrollBy(0, step);
          total += step;
          if (total >= document.body.scrollHeight - window.innerHeight) {
            clearInterval(id);
            res(null);
          }
        }, 200);
      });
    });
    await page.waitForTimeout(900);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
}

async function extractDribbbleShots(page) {
  return page.evaluate(() => {
    const txt = (el) => (el ? (el.textContent || "").trim().replace(/\s+/g, " ") : "");
    const out = [];
    const cards = document.querySelectorAll(
      "li.shot-thumbnail, .shot-thumbnail-container, [data-thumbnail-id], article.shot-thumbnail, figure.shot-thumbnail-fig",
    );
    cards.forEach((card, idx) => {
      const link = card.querySelector("a[href*='/shots/']");
      const title =
        txt(card.querySelector(".shot-title")) ||
        txt(card.querySelector("[class*='title']")) ||
        link?.getAttribute("title") ||
        "";
      const designer =
        txt(card.querySelector(".display-name, .user-information a, [class*='author']")) ||
        txt(card.querySelector("[class*='user']")) ||
        "";
      const img = card.querySelector("img");
      const video = card.querySelector("video, source[type^='video']");
      const tags = Array.from(card.querySelectorAll("[class*='tag']")).map((t) => txt(t)).filter(Boolean);
      const stats = Array.from(card.querySelectorAll("[class*='stat'], [class*='count']")).map((s) => txt(s)).filter(Boolean);
      const profileLink = card.querySelector("a[href^='/']")?.getAttribute("href");
      out.push({
        rank: idx + 1,
        title,
        designer,
        designerProfile:
          profileLink && !profileLink.includes("/shots/") ? `https://dribbble.com${profileLink}` : null,
        href: link?.href ?? null,
        thumb: img?.getAttribute("src") ?? null,
        srcset: img?.getAttribute("srcset") ?? null,
        videoSrc: video?.getAttribute("src") ?? null,
        isVideo: !!video,
        tags: tags.slice(0, 12),
        stats: stats.slice(0, 6),
      });
    });
    return out.filter((s) => s.title || s.href);
  });
}

async function extractDribbbleSingleShot(page) {
  return page.evaluate(() => {
    const txt = (el) => (el ? (el.textContent || "").trim().replace(/\s+/g, " ") : "");
    const title = txt(document.querySelector("h1, .shot-title, [class*='title']"));
    const designer = txt(document.querySelector(".display-name, [class*='author'] a, [class*='user']"));
    const description = txt(document.querySelector(".shot-description, [class*='description']"));
    const tags = Array.from(document.querySelectorAll("a[href*='/tags/']"))
      .map((t) => (t.textContent || "").trim())
      .filter(Boolean);
    const colors = Array.from(document.querySelectorAll("[class*='color-chip'], [class*='palette'] [style*='background']"))
      .map((c) => c.getAttribute("style"))
      .filter(Boolean);
    // Hero media — could be image or video
    const heroVideo = document.querySelector("video.shot-video, [class*='shot-media'] video");
    const heroImage = document.querySelector("img.detail-shot, [class*='shot-media'] img, [class*='hero'] img");
    const stats = Array.from(document.querySelectorAll("[class*='stat'], [class*='count']"))
      .map((s) => (s.textContent || "").trim())
      .filter(Boolean);
    const allImages = Array.from(document.querySelectorAll("img"))
      .map((i) => i.getAttribute("src"))
      .filter((s) => s && (s.includes("dribbble") || s.startsWith("http")));
    return {
      title,
      designer,
      description,
      tags: Array.from(new Set(tags)).slice(0, 20),
      colors: colors.slice(0, 10),
      heroVideoSrc: heroVideo?.getAttribute("src") || heroVideo?.querySelector("source")?.getAttribute("src") || null,
      heroImageSrc: heroImage?.getAttribute("src") || null,
      heroImageSrcset: heroImage?.getAttribute("srcset") || null,
      stats: stats.slice(0, 10),
      images: Array.from(new Set(allImages)).slice(0, 20),
    };
  });
}

async function downloadThumbs(items, dir, sub = "thumbs") {
  await mkdir(join(dir, sub), { recursive: true });
  let downloaded = 0;
  for (const s of items) {
    if (!s.thumb && !s.url) continue;
    const u = s.thumb || s.url;
    try {
      const res = await fetch(u);
      if (!res.ok || !res.body) continue;
      const ext = (u.match(/\.(png|jpg|jpeg|webp|gif|mp4|mov)/i)?.[1] ?? "webp").toLowerCase();
      const safe = slugify(`${String(s.rank ?? downloaded + 1).padStart(2, "0")}-${s.title || s.name || "media"}`);
      const path = join(dir, sub, `${safe}.${ext}`);
      await pipeline(res.body, createWriteStream(path));
      s.localPath = path.replace(PROJECT_ROOT + "/", "");
      downloaded++;
    } catch {
      // ignore
    }
  }
  return downloaded;
}

async function downloadDirect(url, dir, name) {
  try {
    const res = await fetch(url);
    if (!res.ok || !res.body) return null;
    const ext = (url.match(/\.(png|jpg|jpeg|webp|gif|mp4|mov)/i)?.[1] ?? "bin").toLowerCase();
    const path = join(dir, `${slugify(name)}.${ext}`);
    await pipeline(res.body, createWriteStream(path));
    return path;
  } catch {
    return null;
  }
}

async function main() {
  const args = parseArgs(process.argv);
  if (!args.url) {
    console.error("Usage: pnpm fetch-page <url> [--out=DIR] [--wait=ms] [--scroll=N] [--selector=CSS] [--thumbs] [--label=name]");
    process.exit(1);
  }

  const outDir = resolve(args.out ?? defaultOutDir(args.url, args.label));
  await mkdir(outDir, { recursive: true });

  console.log(`→ Output dir: ${outDir.replace(PROJECT_ROOT + "/", "")}`);
  console.log(`→ Launching Chromium`);
  const browser = await chromium.launch({
    headless: true,
    args: ["--disable-blink-features=AutomationControlled"],
  });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    locale: "en-IN",
    deviceScaleFactor: 1.5,
  });
  const page = await context.newPage();

  console.log(`→ Navigating to ${args.url}`);
  await page.goto(args.url, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.waitForLoadState("networkidle", { timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(args.wait);
  if (args.scroll > 0) {
    console.log(`→ Auto-scrolling ${args.scroll} passes`);
    await autoScroll(page, args.scroll);
  }
  if (args.selector) {
    console.log(`→ Waiting for selector ${args.selector}`);
    await page.waitForSelector(args.selector, { timeout: 10_000 }).catch(() => {});
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(800);

  console.log(`→ Capturing screenshots`);
  await page.screenshot({ path: join(outDir, "viewport.png"), fullPage: false });
  await page.screenshot({ path: join(outDir, "fullpage.png"), fullPage: true });

  console.log(`→ Extracting HTML + text`);
  const html = await page.content();
  await writeFile(join(outDir, "rendered.html"), html, "utf8");
  const text = await page
    .evaluate(() => {
      const clone = document.body.cloneNode(true);
      clone.querySelectorAll("script, style, noscript, svg").forEach((n) => n.remove());
      return (clone.textContent || "").replace(/[\t ]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
    })
    .catch(() => "");
  await writeFile(join(outDir, "text.txt"), text.slice(0, 300_000), "utf8");

  const meta = await page.evaluate(() => ({
    title: document.title || null,
    description: document.querySelector("meta[name='description']")?.getAttribute("content") || null,
    canonical: document.querySelector("link[rel='canonical']")?.getAttribute("href") || null,
    ogImage: document.querySelector("meta[property='og:image']")?.getAttribute("content") || null,
  }));
  await writeFile(
    join(outDir, "meta.json"),
    JSON.stringify({ url: args.url, capturedAt: new Date().toISOString(), ...meta }, null, 2),
    "utf8",
  );

  const url = args.url.toLowerCase();
  if (url.includes("dribbble.com/shots/") && !url.endsWith("/popular/animation") && !url.includes("/shots/popular")) {
    console.log(`→ Detected single Dribbble shot — extracting media`);
    const single = await extractDribbbleSingleShot(page);
    await writeFile(join(outDir, "shot.json"), JSON.stringify(single, null, 2), "utf8");
    // Download hero media
    if (single.heroVideoSrc) {
      console.log(`→ Downloading hero video`);
      const path = await downloadDirect(single.heroVideoSrc, outDir, "hero-video");
      if (path) console.log(`  ${path}`);
    }
    if (single.heroImageSrc) {
      console.log(`→ Downloading hero image`);
      const path = await downloadDirect(single.heroImageSrc, outDir, "hero-image");
      if (path) console.log(`  ${path}`);
    }
    if (args.thumbs && single.images.length > 0) {
      console.log(`→ Downloading ${single.images.length} images`);
      const items = single.images.map((u, i) => ({ rank: i + 1, url: u, name: `img-${i + 1}` }));
      await downloadThumbs(items, outDir, "images");
    }
  } else if (url.includes("dribbble.com")) {
    console.log(`→ Detected Dribbble listing — extracting shot cards`);
    const shots = await extractDribbbleShots(page);
    if (args.thumbs && shots.length > 0) {
      console.log(`→ Downloading ${shots.length} thumbnails`);
      const n = await downloadThumbs(shots, outDir);
      console.log(`  Saved ${n} thumbs`);
    }
    await writeFile(join(outDir, "shots.json"), JSON.stringify(shots, null, 2), "utf8");
    console.log(`  Captured ${shots.length} shot cards`);
  }

  await browser.close();
  console.log(`\n✓ Files in ${outDir.replace(PROJECT_ROOT + "/", "")}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
