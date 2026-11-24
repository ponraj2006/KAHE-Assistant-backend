// KAHE website indexer
//
//   node crawl.js                 build / refresh the index (re-runs are fast: unchanged work is cached)
//   node crawl.js --force         re-download every page
//   node crawl.js --list          show which pages are indexed
//   node crawl.js --check <text>  show the text stored for pages whose URL/text contains <text>
//
// What it does:  sitemap + link discovery  ->  main-content extraction (menus/footers removed)
//                ->  PDF text extraction   ->  boilerplate removal  ->  chunk  ->  embed  ->  save
require("dotenv").config();
const crypto = require("crypto");
const fs = require("fs");
const cheerio = require("cheerio");

const SITE_URL = (process.env.COLLEGE_SITE_URL || "https://kahedu.edu.in").replace(/\/+$/, "");
const MAX_PAGES = Number(process.env.SITE_MAX_PAGES || 500);
const MAX_PDFS = Number(process.env.SITE_MAX_PDFS || 30);
const PDF_MAX_CHUNKS = Number(process.env.PDF_MAX_CHUNKS || 25);
const MAX_ARTICLES = Number(process.env.SITE_MAX_ARTICLES || 60); // blog-style articles
// Important pages that are always fetched first (extra ones: SITE_SEED_URLS=/a/,/b/ in .env)
const SEED_PATHS = [
  "/about-us/", "/about-us/vision-and-mission/", "/board-of-trustees/", "/chancellor/",
  "/vice-chancellor/", "/administration/vice-chancellor/", "/administration/kahe-registrar/",
  "/administration/deans/", "/administration/controller-of-examinations/",
  "/administration/finance-officer/", "/IQAC/", "/statutory-committees/",
  "/non-statutory-committees/", "/rti/", "/academics/", "/admission/", "/contact-us/",
  ...(process.env.SITE_SEED_URLS || "").split(",").map(x => x.trim()).filter(Boolean)
];
const PDF_MAX_MB = Number(process.env.PDF_MAX_MB || 10);
const FRESH_HOURS = Number(process.env.SITE_REFRESH_HOURS || 24);
const CHUNK_SIZE = Number(process.env.CHUNK_SIZE || 1000);
const EMBED_MODEL = process.env.EMBED_MODEL;
const UA = "Mozilla/5.0 (compatible; KAHE-Assistant-Indexer/2.0)";

const args = process.argv.slice(2);
const FORCE = args.includes("--force");

const sleep = ms => new Promise(r => setTimeout(r, ms));
const stripWww = h => h.replace(/^www\./, "");
const SITE_HOST = stripWww(new URL(SITE_URL).hostname);

/* ------------------------------------------------------------------ */
/* URLs                                                                */
/* ------------------------------------------------------------------ */
const SKIP_EXT = /\.(jpe?g|png|gif|svg|webp|ico|zip|rar|7z|docx?|xlsx?|pptx?|mp4|mp3|avi|mov|css|js|xml|json|txt)$/i;
const SKIP_PATH = /\/(wp-admin|wp-json|wp-login\.php|feed|xmlrpc\.php|author|tag|cart|checkout|comments)(\/|$)/i;

function normalizeUrl(href, base = SITE_URL) {
  try {
    const u = new URL(href, base);
    if (!/^https?:$/.test(u.protocol)) return null;
    if (stripWww(u.hostname) !== SITE_HOST) return null;
    if (SKIP_PATH.test(u.pathname) || SKIP_EXT.test(u.pathname)) return null;

    // Keep only WordPress "?p=400" style ids; drop tracking/filter parameters.
    const keep = ["p", "page_id"].map(k => [k, u.searchParams.get(k)]).filter(([, v]) => v);
    u.search = "";
    keep.forEach(([k, v]) => u.searchParams.set(k, v));
    u.hash = "";

    if (!/\.[a-z0-9]{2,5}$/i.test(u.pathname) && !u.pathname.endsWith("/")) u.pathname += "/";
    return u.href;
  } catch {
    return null;
  }
}

const HOME = normalizeUrl(SITE_URL);
const SEEDS = SEED_PATHS.map(p => normalizeUrl(p)).filter(Boolean);
const SEED_SET = new Set([HOME, ...SEEDS]);

// "/what-is-nep-meaning-objectives-benefits/" = a blog article, not a core college page.
function isArticleUrl(url) {
  const parts = new URL(url).pathname.split("/").filter(Boolean);
  return parts.length === 1 && (parts[0].match(/-/g) || []).length >= 4;
}

// Lower = crawled earlier: seeds, then shallow pages, blog articles last.
function priority(url) {
  if (SEED_SET.has(url)) return -1;
  const depth = new URL(url).pathname.split("/").filter(Boolean).length;
  return depth + (isArticleUrl(url) ? 20 : 0);
}

async function fetchRetry(url, tries = 3) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml,application/pdf,*/*" },
        redirect: "follow",
        signal: AbortSignal.timeout(25000)
      });
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
      return res;
    } catch (err) {
      lastErr = err;
      await sleep(800 * (i + 1));
    }
  }
  throw lastErr;
}

/* ------------------------------------------------------------------ */
/* robots.txt + sitemaps                                               */
/* ------------------------------------------------------------------ */
let disallow = [];

async function loadRobots() {
  const maps = [];
  try {
    const res = await fetchRetry(`${SITE_URL}/robots.txt`, 1);
    if (!res.ok) return maps;
    let applies = false;
    for (const raw of (await res.text()).split(/\r?\n/)) {
      const m = raw.split("#")[0].trim().match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
      if (!m) continue;
      const key = m[1].toLowerCase(), value = m[2].trim();
      if (key === "user-agent") applies = value === "*";
      else if (key === "disallow" && applies && value) disallow.push(value);
      else if (key === "sitemap") maps.push(value);
    }
  } catch { /* no robots.txt */ }
  return maps;
}

const isAllowed = url => !disallow.some(d => new URL(url).pathname.startsWith(d));

function parseSitemap(xml) {
  return [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map(m => m[1].replace(/&amp;/g, "&"));
}

async function discoverFromSitemaps(extraMaps = []) {
  const queue = [
    `${SITE_URL}/wp-sitemap.xml`, `${SITE_URL}/sitemap_index.xml`, `${SITE_URL}/sitemap.xml`, ...extraMaps
  ];
  const seenMaps = new Set();
  const urls = new Set();

  while (queue.length && seenMaps.size < 40) {
    const sm = queue.shift();
    if (seenMaps.has(sm)) continue;
    seenMaps.add(sm);
    try {
      const res = await fetchRetry(sm, 1);
      if (!res.ok) continue;
      for (const loc of parseSitemap(await res.text())) {
        if (/\.xml(\?|$)/i.test(loc)) queue.push(loc);
        else urls.add(loc);
      }
    } catch { /* try the next one */ }
  }
  return [...urls];
}

/* ------------------------------------------------------------------ */
/* HTML -> clean, structured text lines                                */
/* ------------------------------------------------------------------ */
const JUNK = [
  "script", "style", "noscript", "iframe", "svg", "canvas", "form", "select", "button",
  "nav", "header", "footer", "aside",
  '[role="navigation"]', '[role="banner"]', '[role="contentinfo"]',
  ".menu", ".nav", ".navbar", ".navigation", ".breadcrumb", ".breadcrumbs",
  ".sidebar", ".widget", ".cookie", ".popup", ".modal", ".social", ".share", "#comments"
].join(",");

// Put line breaks / markers in so that text() keeps the page structure.
function structure($, root) {
  root.find("br").replaceWith("\n");
  root.find("h1,h2,h3,h4,h5,h6").each((_, el) => { $(el).prepend("\n## ").append("\n"); });
  root.find("li").each((_, el) => { $(el).prepend("\n- ").append("\n"); });
  root.find("td, th").each((_, el) => { $(el).append(" | "); });
  root.find("tr, p, div, section, article, table, ul, ol, dl, dt, dd, blockquote, figcaption, address")
    .each((_, el) => { $(el).append("\n"); });
}

function linesOf(text) {
  const out = [];
  for (const raw of text.split("\n")) {
    const line = raw
      .replace(/[\s\u00a0\u200b]+/g, " ")
      .replace(/^(\s*\|\s*)+|(\s*\|\s*)+$/g, "")
      .trim();
    if (line.length < 2 || !/[A-Za-z0-9\u0B80-\u0BFF]/.test(line)) continue;
    if (out[out.length - 1] === line) continue;
    out.push(line);
  }
  return out;
}

const cleanTitle = t => (t || "").replace(/\s+/g, " ").trim().split(/\s\|\s/)[0].trim();

// Address / phone / email lines from the footer of the home page.
// Looks inside anything that looks like a footer/contact block, and also at the
// last lines of the page (themes name their footers in many different ways).
function extractContactLines(html) {
  const $ = cheerio.load(html);
  $("script,style,noscript,svg").remove();
  structure($, $("body"));

  const re = /(@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|\+?\d[\d\s\-–()]{8,}\d|\b(phone|tel|telephone|email|e-mail|address|fax|mobile)\b|\b\d{3}\s?\d{3}\b)/i;

  const candidates = [];
  $("footer, [class*='footer'], [id*='footer'], [class*='contact'], [id*='contact']").each((_, el) => {
    candidates.push(...linesOf($(el).text()));
  });
  candidates.push(...linesOf($("body").text()).slice(-60));

  return [...new Set(candidates.filter(line => line.length <= 160 && re.test(line)))].slice(0, 15);
}

function extractPage(html, url) {
  const $ = cheerio.load(html);

  const links = new Set(), pdfLinks = new Set();
  $("a[href]").each((_, el) => {
    const link = normalizeUrl($(el).attr("href"), url);
    if (!link) return;
    (/\.pdf$/i.test(new URL(link).pathname) ? pdfLinks : links).add(link);
  });

  const h1 = cleanTitle($("h1").first().text());
  const og = cleanTitle($('meta[property="og:title"]').attr("content") || $("title").first().text());
  const title = h1 || og || url;
  const modified = $('meta[property="article:modified_time"]').attr("content") || "";
  const canonical = $('link[rel="canonical"]').attr("href") || "";

  const contactLines = url === HOME ? extractContactLines(html) : [];

  // Main content only: menus, headers, footers, sidebars are removed.
  $(JUNK).remove();
  let root = null;
  for (const sel of ["main", "article", ".entry-content", "#content", ".site-content", "#primary", "body"]) {
    const el = $(sel).first();
    if (el.length && el.text().replace(/\s+/g, " ").trim().length >= 200) { root = el; break; }
  }
  if (!root) root = $("body");

  structure($, root);
  const lines = linesOf(root.text()).filter(l => l !== `## ${title}`);

  return {
    url, kind: "html", title, lines, modified, canonical,
    links: [...links], pdfLinks: [...pdfLinks], contactLines
  };
}

/* ------------------------------------------------------------------ */
/* Boilerplate removal: lines repeated across many pages = menus/footers */
/* ------------------------------------------------------------------ */
function dropBoilerplate(pages) {
  const N = pages.length;
  if (N < 8) return 0;

  const freq = new Map();
  for (const p of pages) for (const l of new Set(p.lines)) freq.set(l, (freq.get(l) || 0) + 1);

  const everywhere = Math.ceil(N * 0.4);            // any line on 40% of pages
  const shared = Math.max(4, Math.ceil(N * 0.15));  // longer lines on 15% of pages
  let removed = 0;

  for (const p of pages) {
    const before = p.lines.length;
    p.lines = p.lines.filter(l => {
      const f = freq.get(l);
      return !(f >= everywhere || (l.length >= 25 && f >= shared));
    });
    removed += before - p.lines.length;
  }
  return removed;
}

/* ------------------------------------------------------------------ */
/* Chunking (by headings / paragraphs, never mid-sentence if possible) */
/* ------------------------------------------------------------------ */
function splitLong(line, size) {
  if (line.length <= size) return [line];
  const parts = [];
  let cur = "";
  for (const sentence of line.split(/(?<=[.!?])\s+/)) {
    if (cur && (cur + " " + sentence).length > size) { parts.push(cur); cur = sentence; }
    else cur = cur ? `${cur} ${sentence}` : sentence;
  }
  if (cur) parts.push(cur);
  return parts.flatMap(p => (p.length > size ? p.match(new RegExp(`.{1,${size}}`, "g")) : [p]));
}

function chunkLines(title, lines, size = CHUNK_SIZE, maxChunks = Infinity) {
  const chunks = [];
  let heading = "";
  let buf = [];
  let len = 0;

  const flush = keepLast => {
    if (!buf.length) return;
    const body = buf.join("\n");
    if (body.replace(/\W/g, "").length >= 40) {
      chunks.push(`${title}${heading ? ` — ${heading}` : ""}\n${body}`);
    }
    const last = buf[buf.length - 1];
    buf = keepLast && last.length < 300 && !last.startsWith("## ") ? [last] : [];
    len = buf.length ? last.length : 0;
  };

  for (const rawLine of lines) {
    if (rawLine.startsWith("## ")) {
      flush(false);
      const h = rawLine.slice(3).trim();
      heading = h === title ? "" : h;
      continue;
    }
    for (const line of splitLong(rawLine, size)) {
      if (len + line.length > size && buf.length) flush(true);
      buf.push(line);
      len += line.length + 1;
    }
  }
  flush(false);
  return chunks.slice(0, maxChunks);
}

/* ------------------------------------------------------------------ */
/* PDF text                                                            */
/* ------------------------------------------------------------------ */
function pdfTitle(url) {
  const name = decodeURIComponent(new URL(url).pathname.split("/").pop() || "document");
  return name.replace(/\.pdf$/i, "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
}

function pdfLines(text) {
  return text
    .split("\n")
    .map(l => l.replace(/\s+/g, " ").trim())
    .filter(l => l.length > 1 && !/^--\s*\d+\s+of\s+\d+\s*--$/.test(l));
}

// pdf-parse 2.x
async function readPdfText(buffer) {
  const { PDFParse } = require("pdf-parse");
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText({ first: 30 }); // first 30 pages only
    return result.text || "";
  } finally {
    await parser.destroy().catch(() => {});
  }
}

/* ------------------------------------------------------------------ */
/* Embeddings (with an on-disk cache in MongoDB)                       */
/* ------------------------------------------------------------------ */
async function embedMany(texts) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${process.env.OLLAMA_URL}/api/embed`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: EMBED_MODEL, input: texts, keep_alive: "30m" }),
        signal: AbortSignal.timeout(180000)
      });
      if (!res.ok) throw new Error(await res.text());
      return (await res.json()).embeddings;
    } catch (err) {
      if (attempt >= 3) throw new Error(`Embedding error: ${err.message}`);
      await sleep(2000 * attempt);
    }
  }
}

const hashOf = text => crypto.createHash("sha1").update(`${EMBED_MODEL}\n${text}`).digest("hex");

/* ------------------------------------------------------------------ */
/* Main build                                                          */
/* ------------------------------------------------------------------ */
async function buildIndex(db) {
  const started = Date.now();
  const pagesCol = db.collection("website_pages");
  const chunksCol = db.collection("website_chunks");
  const cacheCol = db.collection("embedding_cache");
  await pagesCol.createIndex({ url: 1 }, { unique: true });
  await chunksCol.createIndex({ url: 1 });
  await cacheCol.createIndex({ hash: 1 }, { unique: true });

  console.log(`Site: ${SITE_URL} | pages <= ${MAX_PAGES} | PDFs <= ${MAX_PDFS} | model ${EMBED_MODEL}`);

  /* ---- 1. discover ---- */
  const robotsMaps = await loadRobots();
  const sitemapUrls = await discoverFromSitemaps(robotsMaps);
  console.log(`Sitemap: ${sitemapUrls.length} URLs found${disallow.length ? ` | robots.txt blocks ${disallow.length} path(s)` : ""}`);

  const queue = [...new Set([HOME, ...SEEDS, ...sitemapUrls.map(u => normalizeUrl(u)).filter(Boolean)])];
  const seen = new Set(queue);
  let articles = 0;
  const pdfSet = new Set();
  const stored = new Set();
  const seenContent = new Set();
  const pages = [];
  const failures = [];
  const thin = [];
  let reused = 0;

  /* ---- 2. fetch + extract pages ---- */
  while (queue.length && pages.length < MAX_PAGES) {
    queue.sort((a, b) => priority(a) - priority(b));
    const url = queue.shift();

    if (/\.pdf$/i.test(new URL(url).pathname)) { pdfSet.add(url); continue; }
    if (!isAllowed(url)) continue;
    if (isArticleUrl(url) && articles >= MAX_ARTICLES) continue;

    let page = null;
    let fromCache = false;

    const cached = FORCE ? null : await pagesCol.findOne({ url });
    if (cached && cached.kind === "html" && Array.isArray(cached.lines) &&
        Date.now() - new Date(cached.fetchedAt) < FRESH_HOURS * 3600e3) {
      page = cached;
      fromCache = true;
      reused++;
    } else {
      try {
        const res = await fetchRetry(url);
        if (!res.ok) { failures.push(`${url} (HTTP ${res.status})`); continue; }

        const type = res.headers.get("content-type") || "";
        if (type.includes("pdf")) { pdfSet.add(url); continue; }
        if (!type.includes("html")) continue;

        const finalUrl = normalizeUrl(res.url) || url;
        page = extractPage(await res.text(), finalUrl);

        const canonical = page.canonical ? normalizeUrl(page.canonical) : null;
        page.url = canonical || finalUrl;
        page.fetchedAt = new Date();

        await pagesCol.updateOne({ url: page.url }, { $set: page }, { upsert: true });
      } catch (err) {
        failures.push(`${url} (${err.message})`);
        continue;
      }
    }

    // The same page can be reached through several URLs (redirects, ?p=ID, duplicates).
    const contentKey = hashOf(`${page.title}\n${page.lines.join("\n")}`);
    if (stored.has(page.url) || seenContent.has(contentKey)) continue;
    stored.add(page.url);
    seenContent.add(contentKey);
    if (isArticleUrl(page.url)) articles++;

    for (const l of page.links || []) if (!seen.has(l)) { seen.add(l); queue.push(l); }
    for (const l of page.pdfLinks || []) pdfSet.add(l);

    const chars = page.lines.join(" ").length;
    if (chars < 200) thin.push(page.url);

    pages.push(page);
    console.log(`[${pages.length}/${MAX_PAGES}] ${fromCache ? "cached" : "fetched"} ${String(page.lines.length).padStart(3)} lines  ${page.url}`);
    if (!fromCache) await sleep(150);
  }

  /* ---- 3. PDFs ---- */
  const pdfPages = [];
  let pdfReady = true;
  try { if (!require("pdf-parse").PDFParse) throw new Error("old version"); }
  catch { pdfReady = false; console.warn("PDF reading is OFF. Enable it with:  npm install pdf-parse@latest"); }

  if (pdfReady) {
    const pdfUrls = [...pdfSet].filter(isAllowed).slice(0, MAX_PDFS);
    console.log(`PDFs: ${pdfSet.size} linked, reading ${pdfUrls.length}`);

    for (const url of pdfUrls) {
      const cached = FORCE ? null : await pagesCol.findOne({ url });
      if (cached && cached.kind === "pdf" && Array.isArray(cached.lines) &&
          Date.now() - new Date(cached.fetchedAt) < FRESH_HOURS * 3600e3) {
        pdfPages.push(cached);
        console.log(`[pdf] cached ${String(cached.lines.length).padStart(4)} paragraphs  ${url}`);
        continue;
      }

      try {
        const res = await fetchRetry(url, 2);
        if (!res.ok) { failures.push(`${url} (HTTP ${res.status})`); continue; }
        const size = Number(res.headers.get("content-length") || 0);
        if (size > PDF_MAX_MB * 1024 * 1024) { failures.push(`${url} (PDF larger than ${PDF_MAX_MB} MB, skipped)`); continue; }

        const text = await readPdfText(Buffer.from(await res.arrayBuffer()));
        const lines = pdfLines(text);
        const doc = { url, kind: "pdf", title: pdfTitle(url), lines, fetchedAt: new Date() };

        await pagesCol.updateOne({ url }, { $set: doc }, { upsert: true });
        if (!lines.length) { failures.push(`${url} (no readable text - scanned PDF?)`); continue; }

        pdfPages.push(doc);
        console.log(`[pdf] fetched ${String(lines.length).padStart(4)} paragraphs  ${url}`);
        await sleep(150);
      } catch (err) {
        failures.push(`${url} (${err.message})`);
      }
    }
  }

  /* ---- 4. boilerplate removal + chunking ---- */
  const removed = dropBoilerplate(pages);
  console.log(`Removed ${removed} repeated menu/footer lines`);

  const home = pages.find(p => p.url === HOME);
  const extra = home?.contactLines?.length
    ? [{
        url: HOME, kind: "html",
        title: "Contact details of Karpagam Academy of Higher Education (KAHE)",
        lines: home.contactLines
      }]
    : [];

  const records = [];
  for (const p of [...pages, ...extra, ...pdfPages]) {
    const chunks = chunkLines(p.title, p.lines, CHUNK_SIZE, p.kind === "pdf" ? PDF_MAX_CHUNKS : Infinity);
    for (const text of chunks) records.push({ url: p.url, title: p.title, kind: p.kind, text, hash: hashOf(text) });
  }
  console.log(`Chunks to index: ${records.length} (from ${pages.length} pages + ${pdfPages.length} PDFs)`);

  /* ---- 5. embeddings (reuse cached ones) ---- */
  const vectors = new Map();
  const allHashes = [...new Set(records.map(r => r.hash))];

  for (let i = 0; i < allHashes.length; i += 500) {
    const found = await cacheCol.find({ hash: { $in: allHashes.slice(i, i + 500) } }).toArray();
    found.forEach(d => vectors.set(d.hash, d.embedding));
  }

  const missing = records.filter((r, i, a) => !vectors.has(r.hash) && a.findIndex(x => x.hash === r.hash) === i);
  console.log(`Embeddings: ${vectors.size} reused, ${missing.length} to compute`);

  const BATCH = 16;
  const embedStart = Date.now();
  for (let i = 0; i < missing.length; i += BATCH) {
    const batch = missing.slice(i, i + BATCH);
    const result = await embedMany(batch.map(r => r.text));

    await cacheCol.bulkWrite(batch.map((r, j) => {
      vectors.set(r.hash, result[j]);
      return {
        updateOne: {
          filter: { hash: r.hash },
          update: { $set: { hash: r.hash, embedding: result[j] } },
          upsert: true
        }
      };
    }));

    const done = Math.min(i + BATCH, missing.length);
    const perItem = (Date.now() - embedStart) / done;
    const left = Math.round((perItem * (missing.length - done)) / 60000);
    console.log(`Embedded ${done}/${missing.length}  (~${left} min left)`);
  }

  /* ---- 6. save (new chunks first, then drop the old ones) ---- */
  const runId = Date.now();
  const fetchedAt = new Date();
  for (let i = 0; i < records.length; i += 200) {
    await chunksCol.insertMany(
      records.slice(i, i + 200).map(r => ({
        url: r.url, title: r.title, kind: r.kind, text: r.text,
        hash: r.hash, embedding: vectors.get(r.hash), runId, fetchedAt
      }))
    );
  }
  await chunksCol.deleteMany({ runId: { $ne: runId } });
  await cacheCol.deleteMany({ hash: { $nin: allHashes } });

  /* ---- 7. report ---- */
  const indexed = records.map(r => r.url);
  const keyPages = ["vice-chancellor", "registrar", "chancellor", "deans", "controller", "finance", "admission", "hostel", "placement", "library", "contact"];
  const lines = [
    `KAHE website index report  (${new Date().toISOString()})`,
    `Pages indexed: ${pages.length} (${reused} from cache) | PDFs indexed: ${pdfPages.length} | Chunks: ${records.length}`,
    `Blog-style articles: ${articles} (limit ${MAX_ARTICLES}) | Menu/footer lines removed: ${removed}`,
    `Time: ${Math.round((Date.now() - started) / 60000)} min`,
    "",
    "Key pages:",
    ...keyPages.map(k => `  ${indexed.some(u => u.toLowerCase().includes(k)) ? "OK     " : "MISSING"}  ${k}`),
    "",
    `Pages with very little text (may be built with JavaScript): ${thin.length}`,
    ...thin.slice(0, 25).map(u => `  ${u}`),
    "",
    `Failed / skipped: ${failures.length}`,
    ...failures.slice(0, 40).map(u => `  ${u}`)
  ];
  fs.writeFileSync("crawl-report.txt", lines.join("\n"));
  console.log("\n" + lines.join("\n"));
  console.log("\nDone. The server picks up the new index within a minute (no restart needed).");
}

/* ------------------------------------------------------------------ */
/* Inspection commands                                                 */
/* ------------------------------------------------------------------ */
async function listIndex(db) {
  const rows = await db.collection("website_chunks").aggregate([
    { $group: { _id: "$url", chunks: { $sum: 1 }, title: { $first: "$title" } } },
    { $sort: { _id: 1 } }
  ]).toArray();
  rows.forEach(r => console.log(String(r.chunks).padStart(3), "chunks ", r._id, " -", r.title));
  console.log(`\n${rows.length} pages, ${rows.reduce((s, r) => s + r.chunks, 0)} chunks`);
}

async function checkIndex(db, term) {
  if (!term) return console.log("Usage: node crawl.js --check <text>");
  const re = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const docs = await db.collection("website_chunks")
    .find({ $or: [{ url: re }, { text: re }] }, { projection: { url: 1, text: 1 } })
    .limit(8).toArray();

  if (!docs.length) return console.log("Nothing indexed matches that text (checked page URLs and page text).");
  docs.forEach(d => console.log(`\n--- ${d.url}\n${d.text.slice(0, 500)}`));
}

async function main() {
  const { MongoClient } = require("mongodb");
  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  const db = client.db(process.env.DB_NAME);

  try {
    if (args.includes("--list")) return await listIndex(db);
    const i = args.indexOf("--check");
    if (i !== -1) return await checkIndex(db, args[i + 1]);
    await buildIndex(db);
  } finally {
    await client.close();
  }
}

module.exports = { normalizeUrl, extractPage, dropBoilerplate, chunkLines, parseSitemap, linesOf, pdfLines, readPdfText };

if (require.main === module) {
  main().catch(err => { console.error("Crawl failed:", err); process.exit(1); });
}