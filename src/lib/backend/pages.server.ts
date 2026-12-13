// Serves the website's single-page app with its published content and search-engine tags
// already inside the HTML, so visitors and Google see the right page immediately.
import siteHtmlRaw from "@/legacy/site.html?raw";

/**
 * The website's script (about 350 KB) used to be written into every page. It now lives in its own file,
 * /app.js?v=<hash>, which browsers keep for a year, so each page's HTML is much smaller and faster to load.
 * The script text is the same, in the same place on the page, so the site behaves exactly as before.
 * If the script cannot be found (the template changed), the page simply keeps it inline as before.
 */
const APP_OPEN = '<div id="savebar"></div>\n\n<script>\n';
const appSplit = (() => {
  const i = siteHtmlRaw.indexOf(APP_OPEN);
  const end = siteHtmlRaw.lastIndexOf("</script>");
  if (i < 0 || end < i) return { html: siteHtmlRaw, js: "", ver: "" };
  const js = siteHtmlRaw.slice(i + APP_OPEN.length, end);
  let h = 0x811c9dc5;
  for (let k = 0; k < js.length; k++) {
    h ^= js.charCodeAt(k);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  const ver = h.toString(16) + "-" + js.length.toString(36);
  const html = siteHtmlRaw.slice(0, i) + '<div id="savebar"></div>\n\n<script src="/app.js?v=' + ver + '"></script>' + siteHtmlRaw.slice(end + "</script>".length);
  return { html, js, ver };
})();

/** Serves the website script as a file (cached for a year; the address changes whenever the script does). */
export function serveAppJs(request: Request): Response {
  if (!appSplit.js) return new Response("Not found", { status: 404 });
  return new Response(request.method === "HEAD" ? null : appSplit.js, {
    headers: {
      "content-type": "text/javascript; charset=utf-8",
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
    },
  });
}
/**
 * The page's styles (about 48 KB) used to be written into every page as two <style> blocks. They now live in
 * their own file, /app.css?v=<hash>, kept by browsers for a year, so the HTML is much smaller and the share of
 * real text in it (the "text-HTML ratio" SEO audits measure) is much higher. The rules and their order are unchanged.
 * If the blocks cannot be found, the page simply keeps them inline as before.
 */
const cssSplit = (() => {
  const headEnd = appSplit.html.indexOf("</head>");
  if (headEnd < 0) return { html: appSplit.html, css: "", ver: "" };
  const head = appSplit.html.slice(0, headEnd);
  const re = /<style>([\s\S]*?)<\/style>\n?/g;
  let css = "";
  let first = -1;
  let m: RegExpExecArray | null;
  while ((m = re.exec(head))) {
    if (first < 0) first = m.index;
    css += m[1] + "\n";
  }
  if (first < 0 || css.length < 1000) return { html: appSplit.html, css: "", ver: "" };
  let h = 0x811c9dc5;
  for (let k = 0; k < css.length; k++) {
    h ^= css.charCodeAt(k);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  const ver = h.toString(16) + "-" + css.length.toString(36);
  const newHead = head.replace(re, () => "").slice(0, first) + '<link rel="stylesheet" href="/app.css?v=' + ver + '">\n' + head.replace(re, () => "").slice(first);
  return { html: newHead + appSplit.html.slice(headEnd), css, ver };
})();
const siteHtml = cssSplit.html;

/** Serves the website styles as a file (cached for a year; the address changes whenever the styles do). */
export function serveAppCss(request: Request): Response {
  if (!cssSplit.css) return new Response("Not found", { status: 404 });
  return new Response(request.method === "HEAD" ? null : cssSplit.css, {
    headers: {
      "content-type": "text/css; charset=utf-8",
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
    },
  });
}
import { categoryCover, projectCategories, projectCover, projectPath, projectSitemapPaths, publishedProjects } from "./projects.server";
import { adminKeyConfigured } from "./auth.server";
import { publicView, readSiteCached } from "./site-data.server";
import { toolInfo } from "./tool-info";
import { PAGE_COPY_DEFAULT, cleanRich, pageCopyFor } from "./page-copy";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- free-form site JSON
type Json = any;

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const plain = (s: unknown) =>
  String(s ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/[#*_>`]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const slugify = (v: string) =>
  v
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+/, "")
    .replace(/-+$/, "");

function absImg(u: unknown, origin: string): string {
  const s = String(u || "");
  // A sample path left in the admin ("/your-image-path/og-image.jpg") must never be published as a real image.
  if (/your-image-path|yourdomain|example\.(com|org)\b|%[a-z_]+%/i.test(s)) return "";
  if (/^https?:\/\//.test(s)) return s;
  if (s.startsWith("/")) return origin + s;
  return "";
}

/** Indexing rule for every public page (the admin and unknown addresses use their own noindex values). */
const ROBOTS_INDEX = "index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1";

const HOME_KEYWORDS = "DHA Multan Development Charges & Plot Owners";
const HOME_TITLE_DEFAULT = "DHA Multan Plot Updates, Charges & Free Tools | DHAMULTAN";
const HOME_H1_DEFAULT = "DHA Multan Plot Updates, Development Charges and Free Property Tools";
const PHONE_DEFAULT = "061-4554790";
const WHATSAPP_DEFAULT = "0346-8811342";
const HOME_DESC =
  "DHA Multan development charges, relief scheme 2026 updates and plot prices. Free calculators, property news and guides for plot owners in Multan.";

/** Site name used in titles and schema. A name that presents the site as DHA Multan itself is replaced: this is an independent site. */
function brandName(d: Json): string {
  const t = String(d.title || "").trim();
  if (!t || /^\s*(dha\s+multan|defen[cs]e housing authority)/i.test(t)) return "DHAMULTAN";
  return t;
}

type Meta = { title: string; desc: string; type?: string | undefined; img?: string | undefined; robots?: string | undefined };

function pageMetaBase(d: Json, path: string, origin: string): Meta {
  const title = brandName(d);
  const seo = (d.seo || {}) as Json;
  // Same rule as the website script: a template without %page% falls back to the default. Common alternative tokens
  // (%page_title%, %title%, %site_name%...) are understood, and no "%token%" is ever left in a title.
  const rawTpl = String(seo.tpl || "").replace(/%(?:page_title|pagetitle|title)%/gi, "%page%").replace(/%(?:site_name|sitename|site_title)%/gi, "%site%");
  const tplStr = rawTpl.includes("%page%") ? rawTpl : "%page% | %site%";
  const tpl = (t: string) => tplStr.replace("%page%", () => t).replace("%site%", () => title).replace(/%[a-z_]+%/gi, "").replace(/\s{2,}/g, " ").trim();
  // Home title: admin field if set, else site name + keywords when the name alone is too short (ideal: 50-60 characters).
  // A home title that presents the site as the official authority is replaced: this is an independent site.
  const officialLike = (t: string) => /^\s*defen[cs]e housing authority/i.test(t);
  const homeSet = String(seo.home || "").trim();
  const homeTitle = homeSet && !officialLike(homeSet) ? homeSet : officialLike(title) || title.length < 50 ? HOME_TITLE_DEFAULT : title;
  const siteDesc = String(seo.desc || "").trim() || HOME_DESC;
  const def: Meta = { title: homeTitle, desc: siteDesc, img: absImg(seo.og, origin) };
  const segs = path.split("/").filter(Boolean).map((s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  });
  if (segs[0] === "admin") return { title: "Admin | " + title, desc: "", robots: "noindex,nofollow" };
  if (!segs.length) return def;
  const [a, b] = segs;
  if (a === "newsflash" && b) {
    const art = (d.arts || []).find((x: Json) => x.slug === b);
    if (art) return { title: tpl(art.title), desc: String(art.sum || def.desc), type: "article", img: absImg(art.img, origin) || def.img };
  }
  if (a === "newsflash") return { ...def, title: tpl("Newsflash"), desc: `Latest property notices and updates summarised by ${title}.` };
  if (a === "projects") {
    const p = segs[2] ? publishedProjects(d).find((x: Json) => x.slug === segs[2]) : null;
    if (p) {
      const desc = (String(p.sum || "").trim() || plain(p.body)).slice(0, 155) || def.desc;
      return { title: tpl(p.title), desc, img: absImg(projectCover(p), origin) || def.img };
    }
    const c = b ? projectCategories(d).find((x) => x.slug === b) : null;
    if (c) {
      return {
        ...def,
        title: tpl(c.name),
        desc: c.sum.trim() || `${c.name} by ${title}: photos and details of each project.`,
        img: absImg(categoryCover(d, c), origin) || def.img,
      };
    }
    // A projects hub with nothing published is a thin page: keep it out of search results until it has real content.
    return { ...def, title: tpl("Projects"), desc: `Projects by ${title}: photos and details, grouped by category.`, ...(publishedProjects(d).length || pageCopyFor(d, "/projects") ? {} : { robots: "noindex,follow" }) };
  }
  if (a === "videos" && b) {
    const v = (d.vids || []).find((x: Json) => x.slug === b);
    if (v) return { title: tpl(v.title), desc: plain(v.desc).slice(0, 155) || def.desc, type: "video.other", img: absImg(v.thumb, origin) || def.img };
  }
  if (a === "videos") return { ...def, title: tpl("Videos"), desc: `Watch ${title} videos, played from our official channels.` };
  if (a === "gallery") return { ...def, title: tpl("Gallery"), desc: `Photo gallery from ${title}.` };
  if (a === "faqs" && b) {
    const q = (d.faqs || []).find((x: Json) => x && x.hide === true && x.pub !== false && x.slug === b && faqText(x.a));
    if (q) return { ...def, title: tpl(String(q.q)), desc: faqText(q.a).replace(/\s+/g, " ").slice(0, 155) || def.desc };
  }
  if (a === "faqs") return { ...def, title: tpl("FAQs"), desc: `Answers to frequently asked questions from ${title}.` };
  if (a === "doc") return { ...def, title: tpl("Documents"), desc: `Property checklists and document templates from ${title}.` };
  if (a === "featured" && b) {
    const f = (d.slides || []).find((x: Json) => x.slug === b);
    if (f) return { title: tpl(f.t), desc: plain(f.s || f.body).slice(0, 155) || def.desc, img: absImg(f.img, origin) || def.img };
  }
  if (a === "tools" && b) {
    const t = (d.boxes || []).find((x: Json) => slugify(String(x.title || "")) === b);
    // /tools/<tool>/admin is a login screen: keep it out of search results (no duplicate of the tool page).
    if (t) return { ...def, title: tpl(t.title), desc: String(t.dis || def.desc), ...(segs[2] === "admin" ? { robots: "noindex,nofollow" } : {}) };
  }
  const pg = (d.pages || []).find((x: Json) => x.slug === a && x.pub);
  if (pg) return { ...def, title: tpl(pg.title), desc: plain(pg.body).slice(0, 155) || def.desc };
  return def;
}

const safeDecode = (s: string): string => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

/** Puts the page's own name in front of a description so two pages never share the same meta description. */
function named(name: string, desc: string): string {
  const n = name.trim();
  const t = desc.trim();
  if (!n) return t;
  if (t.toLowerCase().startsWith(n.toLowerCase())) return t;
  const full = t ? `${n}: ${t}` : n;
  if (full.length <= 160) return full;
  const cut = full.slice(0, 157);
  return cut.slice(0, Math.max(cut.lastIndexOf(" "), 100)).replace(/[\s,.;:-]+$/, "") + "...";
}

function pageMetaAuto(d: Json, path: string, origin: string): Meta {
  const m = pageMetaBase(d, path, origin);
  if (m.robots === "noindex,nofollow") return m;
  const segs = path.split("/").filter(Boolean).map(safeDecode);
  if (!segs.length) return m;
  const [a, b] = segs;
  // Newsflash articles already have their own summary. Other pages (legal pages, tools, projects, videos, FAQs)
  // can share a default or a template-like opening, so they get their name in front.
  if (a === "newsflash" && b) return m;
  const name = String(m.title || "").split(" | ")[0] || "";
  const defaultDesc = pageMetaBase(d, "/", origin).desc;
  if (!m.desc || m.desc === defaultDesc || a === "tools" || (d.pages || []).some((x: Json) => x && x.pub && x.slug === a)) {
    return { ...m, desc: named(name, m.desc || "") };
  }
  return m;
}

/* ---------- Page SEO (Admin > Page SEO): per-page meta description, target keywords, schema type, JSON-LD ---------- */
const PAGE_SCHEMA_TYPES = ["WebPage", "AboutPage", "ContactPage", "CollectionPage", "Article", "NewsArticle", "BlogPosting", "Service", "LocalBusiness", "RealEstateAgent", "Product"];

type PageSeo = { desc: string; kw: string[]; type: string; ld: unknown[] };

/** Admin entry for this address (keys are paths such as "/", "/newsflash", "/tools/my-tool"), cleaned up. */
function pageSeoOf(d: Json, path: string): PageSeo | null {
  const all = d.pageSeo;
  if (!all || typeof all !== "object" || Array.isArray(all)) return null;
  const key = normPath(path);
  const raw = (all as Json)[key] ?? (all as Json)[safeDecode(key)];
  if (!raw || typeof raw !== "object") return null;
  const desc = String(raw.desc || "").replace(/\s+/g, " ").trim().slice(0, 320);
  const seen = new Set<string>();
  const kw = String(raw.kw || "")
    .split(/[,\n;]+/)
    .map((k) => k.replace(/\s+/g, " ").trim().slice(0, 60))
    .filter((k) => k && !seen.has(k.toLowerCase()) && seen.add(k.toLowerCase()))
    .slice(0, 20);
  const type = PAGE_SCHEMA_TYPES.includes(String(raw.type || "")) ? String(raw.type) : "";
  return { desc, kw, type, ld: parseCustomLd(raw.ld) };
}

/** Custom JSON-LD pasted in the admin (with or without the <script> tags). Invalid JSON is ignored, never published. */
function parseCustomLd(v: unknown): unknown[] {
  let t = String(v || "").trim();
  if (!t || t.length > 30000) return [];
  t = t.replace(/<script\b[^>]*>/gi, "").replace(/<\/script>/gi, "").trim();
  let j: unknown;
  try {
    j = JSON.parse(t);
  } catch {
    return [];
  }
  const list = Array.isArray(j) ? j : [j];
  return list
    .filter((o) => o && typeof o === "object" && !Array.isArray(o))
    .slice(0, 10)
    .map((o) => ((o as Json)["@context"] ? o : { "@context": "https://schema.org", ...(o as Json) }));
}

function pageMeta(d: Json, path: string, origin: string): Meta {
  const m = pageMetaAuto(d, path, origin);
  if (m.robots === "noindex,nofollow") return m;
  const ps = pageSeoOf(d, path);
  return ps?.desc ? { ...m, desc: ps.desc } : m;
}

// FAQ answers are rich text (HTML) or old plain text: reduce either to readable text.
const faqText = (v: unknown): string => {
  let s = String(v ?? "");
  if (/^\s*<(p|h[1-6]|ul|ol|div|blockquote|table|hr)[\s>/]/i.test(s)) {
    s = s
      .replace(/<\/(p|h[1-6]|li|div|blockquote|tr)>|<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, "&");
  } else {
    s = s.replace(/\*\*/g, "");
  }
  return s.replace(/[ \t]+\n/g, "\n").replace(/\n{2,}/g, "\n").trim();
};

// FAQ page: tells Google about every published question (schema.org FAQPage).
function faqJsonLd(d: Json, only?: string): string {
  const ok = new Set((d.faqCats || []).filter((c: Json) => c && c.pub !== false).map((c: Json) => String(c.id)));
  const items = (d.faqs || []).filter(
    (f: Json) =>
      f &&
      f.pub !== false &&
      ok.has(String(f.cat)) &&
      String(f.q || "").trim() &&
      faqText(f.a) &&
      (only ? f.hide === true && f.slug === only : f.hide !== true),
  );
  if (!items.length) return "";
  const ld = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f: Json) => ({
      "@type": "Question",
      name: String(f.q).trim(),
      acceptedAnswer: { "@type": "Answer", text: faqText(f.a) },
    })),
  };
  return JSON.stringify(ld).replace(/</g, "\\u003c");
}

const HOME_FAQ_DEF: [string, string][] = [["What is Dhamultan?", "Dhamultan is an independent information website for plot owners, buyers and investors who follow DHA Multan. It offers plain-language news summaries, free calculators and checklists."], ["Is Dhamultan the official DHA Multan website?", "No. Dhamultan is not DHA Multan and does not sell plots. Always confirm important details, fees and deadlines with the society office."], ["Where can I find DHA Multan development charges and relief scheme updates?", "Open the Newsflash page. Each update summarises a public notice and links to the issuing source, so you can check the dates and conditions yourself."], ["Are the calculators on this site accurate?", "They give estimates only. Final figures for transfer costs, instalments or area depend on the society, the relevant government office or your bank, so confirm them in writing."], ["What should I check before buying or transferring a plot?", "Check the allotment or ownership papers against the society record, confirm all dues and development charges are cleared, verify the plot size and category, and keep a receipt for every payment made through official channels."]];

/** Home page Q&A markup: the first 5 published FAQs, or the built-in answers (must match what site.html shows on the home page). */
function homeFaqJsonLd(d: Json): string {
  const ok = new Set((d.faqCats || []).filter((c: Json) => c && c.pub !== false).map((c: Json) => String(c.id)));
  let qa: [string, string][] = (d.faqs || [])
    .filter((f: Json) => f && f.pub !== false && ok.has(String(f.cat)) && String(f.q || "").trim() && faqText(f.a) && f.hide !== true)
    .slice(0, 5)
    .map((f: Json): [string, string] => [String(f.q).trim(), faqText(f.a)]);
  if (!qa.length) qa = HOME_FAQ_DEF;
  return ldScript({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: qa.map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })),
  });
}

const normPath = (p: string): string => p.replace(/\/+$/, "") || "/";

const ldScript = (o: unknown): string => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;

/** Only a real calendar date (2026-11-14 or 2026-11-14T10:00:00Z) is passed on; anything else is left out. */
const isoDate = (v: unknown): string | undefined => {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(v ?? "").trim());
  return m && !Number.isNaN(Date.parse(m[1]!)) ? m[1] : undefined;
};

const STATIC_PAGES = ["newsflash", "projects", "doc", "videos", "gallery", "faqs"];

/**
 * True when the address is a page the website really has (it mirrors parsePath() in site.html).
 * Anything else used to be answered with the home page and a 200 status, which Google counts as a
 * "soft 404"; unknown addresses now get a real 404 status (the visitor still sees the website).
 */
function isKnownPath(d: Json, rawPath: string): boolean {
  const path = normPath(rawPath);
  if (path === "/" || path === "/admin" || path.startsWith("/admin/")) return true;
  const segs = path.split("/").filter(Boolean).map(safeDecode);
  const [a, b, c] = segs;
  const n = segs.length;
  if (n === 1) return STATIC_PAGES.includes(a!) || (d.pages || []).some((x: Json) => x && x.pub && x.slug === a);
  if (a === "newsflash" && n === 2) return (d.arts || []).some((x: Json) => x && x.pub && x.slug === b);
  if (a === "projects" && n === 2) return projectCategories(d).some((x) => x.slug === b);
  if (a === "projects" && n === 3) return publishedProjects(d).some((x: Json) => x.slug === c);
  if (a === "videos" && n === 2) return (d.vids || []).some((x: Json) => x && x.pub && x.slug === b);
  if (a === "featured" && n === 2) return (d.slides || []).some((x: Json) => x && x.slug === b && String(x.t || "").trim());
  if (a === "faqs" && n === 2) {
    const ok = new Set((d.faqCats || []).filter((x: Json) => x && x.pub !== false).map((x: Json) => String(x.id)));
    return (d.faqs || []).some(
      (f: Json) => f && f.hide === true && f.pub !== false && f.slug === b && ok.has(String(f.cat)) && String(f.q || "").trim() && faqText(f.a),
    );
  }
  if (a === "tools" && (n === 2 || n === 3)) return (d.boxes || []).some((x: Json) => slugify(String(x.title || "")) === b);
  return false;
}

/** Brand schema for the home page: tells Google the site's name, logo and address. */
function siteJsonLd(d: Json, origin: string): string[] {
  const name = brandName(d);
  const logo = absImg(d.logoImg, origin) || origin + "/logo.png";
  const desc = String(d.seo?.desc || "").trim();
  const orgId = origin + "/#organization";
  // Real contact details entered in the admin (Website SEO > Business & contact details).
  const b = (d.biz || {}) as Json;
  const addr = String(b.addr || "").trim();
  const tel = String(b.phone || PHONE_DEFAULT).replace(/[^\d+]/g, "");
  const waTel = String((d.wa && d.wa.num) || WHATSAPP_DEFAULT).replace(/[^\d+]/g, "");
  const email = String(b.email || "").trim();
  const same = [b.fb, b.ig, b.yt, b.li, b.x].map((u) => String(u || "").trim()).filter((u) => /^https?:\/\/[^\s"<>]+$/.test(u));
  const contact = {
    ...(addr ? { address: { "@type": "PostalAddress", streetAddress: addr } } : {}),
    ...(tel.length >= 5 ? { telephone: tel } : {}),
    contactPoint: [
      ...(tel.length >= 5 ? [{ "@type": "ContactPoint", contactType: "customer support", telephone: tel, areaServed: "PK", availableLanguage: ["en", "ur"] }] : []),
      ...(waTel.length >= 5 ? [{ "@type": "ContactPoint", contactType: "customer support (WhatsApp only)", telephone: waTel, areaServed: "PK", availableLanguage: ["en", "ur"] }] : []),
    ],
    ...(/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email) ? { email } : {}),
    ...(same.length ? { sameAs: same } : {}),
  };
  return [
    ldScript({
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": orgId,
      name,
      url: origin + "/",
      logo: { "@type": "ImageObject", url: logo },
      ...(desc ? { description: desc } : {}),
      ...contact,
    }),
    ldScript({
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": origin + "/#website",
      name,
      alternateName: name.toUpperCase() === "DHAMULTAN" ? "Dhamultan.online" : "DHAMULTAN",
      url: origin + "/",
      inLanguage: "en",
      publisher: { "@id": orgId },
    }),
  ];
}

/** Breadcrumb trail (Home > Projects > Category > Project, etc.) so search results can show the page's place in the site. */
function breadcrumbJsonLd(d: Json, path: string, origin: string): string {
  const segs = normPath(path).split("/").filter(Boolean).map(safeDecode);
  const [a, b, c] = segs;
  const trail: [string, string][] = [["Home", "/"]];
  if (a === "newsflash" && segs.length === 2) {
    const art = (d.arts || []).find((x: Json) => x && x.pub && x.slug === b);
    if (!art) return "";
    trail.push(["Newsflash", "/newsflash"], [String(art.title), "/newsflash/" + b]);
  } else if (a === "projects" && segs.length >= 2) {
    const cat = projectCategories(d).find((x) => x.slug === b);
    if (!cat) return "";
    trail.push(["Projects", "/projects"], [cat.name, "/projects/" + cat.slug]);
    if (segs.length === 3) {
      const pj = publishedProjects(d).find((x: Json) => x.slug === c);
      if (!pj) return "";
      trail.push([String(pj.title), "/projects/" + b + "/" + c]);
    }
  } else if (a === "videos" && segs.length === 2) {
    const v = (d.vids || []).find((x: Json) => x && x.pub && x.slug === b);
    if (!v) return "";
    trail.push(["Videos", "/videos"], [String(v.title), "/videos/" + b]);
  } else if (a === "faqs" && segs.length === 2) {
    const q = (d.faqs || []).find((x: Json) => x && x.hide === true && x.pub !== false && x.slug === b);
    if (!q) return "";
    trail.push(["FAQs", "/faqs"], [String(q.q), "/faqs/" + b]);
  } else return "";
  return ldScript({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map(([name, p], i) => ({ "@type": "ListItem", position: i + 1, name, item: origin + encodeURI(p) })),
  });
}

/** Newsflash articles: NewsArticle schema (same fields the admin preview shows). */
function articleJsonLd(d: Json, path: string, origin: string): string {
  const segs = normPath(path).split("/").filter(Boolean).map(safeDecode);
  if (segs[0] !== "newsflash" || segs.length !== 2) return "";
  const a = (d.arts || []).find((x: Json) => x && x.pub && x.slug === segs[1]);
  if (!a) return "";
  const img = absImg(a.img, origin) || absImg(d.seo?.og, origin);
  const published = isoDate(a.date);
  return ldScript({
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: String(a.title || ""),
    description: String(a.sum || ""),
    mainEntityOfPage: origin + "/newsflash/" + encodeURI(segs[1]!),
    articleSection: String(a.cat || ""),
    inLanguage: "en-PK",
    ...(img ? { image: [img] } : {}),
    ...(published ? { datePublished: published } : {}),
    publisher: { "@type": "Organization", name: brandName(d), url: origin + "/" },
  });
}

/**
 * Plain links to the main pages, placed in <noscript>. The website draws its own menu with
 * JavaScript, so crawlers and link-preview bots that do not run scripts still find every page.
 */
function crawlNav(d: Json): string {
  const links: [string, string][] = [["Home", "/"], ["Newsflash", "/newsflash"], ["Projects", "/projects"]];
  for (const c of projectCategories(d)) links.push([c.name, "/projects/" + c.slug]);
  links.push(["Documents", "/doc"]);
  if ((d.vids || []).some((v: Json) => v && v.pub && v.url)) links.push(["Videos", "/videos"]);
  if ((d.gal || []).some((g: Json) => g && g.pub && g.img)) links.push(["Gallery", "/gallery"]);
  // The FAQs page also lists every question that has its own page, so crawlers can reach all of them from here.
  if ((d.faqs || []).some((f: Json) => f && f.pub !== false && (f.hide !== true || f.slug) && String(f.q || "").trim() && faqText(f.a))) links.push(["FAQs", "/faqs"]);
  for (const p of d.pages || []) if (p && p.pub && p.kind !== "link" && p.slug) links.push([String(p.title || p.slug), "/" + p.slug]);
  for (const p of publishedProjects(d)) links.push([String(p.title), projectPath(d, p)]);
  for (const a of (d.arts || []).filter((x: Json) => x && x.pub && x.slug).slice(0, 25)) links.push([String(a.title), "/newsflash/" + a.slug]);
  const li = links.slice(0, 60).map(([t, u]) => `<li><a href="${esc(encodeURI(u))}">${esc(t)}</a></li>`);
  return `<noscript><nav aria-label="Site pages"><ul>${li.join("")}</ul></nav></noscript>`;
}

/** Basic page markup (schema.org WebPage, or the type chosen in Admin > Page SEO) so every indexable page carries structured data. */
function webPageJsonLd(d: Json, m: Meta, url: string, origin: string, ps: PageSeo | null = null): string {
  const type = ps?.type || "WebPage";
  const site = brandName(d);
  const img = m.img || absImg(d.logoImg, origin) || origin + "/logo.png";
  const base: Json = { "@context": "https://schema.org", "@type": type, name: m.title, url, ...(m.desc ? { description: m.desc } : {}), inLanguage: "en-PK" };
  if (ps?.kw.length) base.keywords = ps.kw.join(", ");
  if (["Article", "NewsArticle", "BlogPosting"].includes(type)) {
    Object.assign(base, { headline: m.title, mainEntityOfPage: url, image: [img], publisher: { "@id": origin + "/#organization" } });
    delete base.name;
  } else if (["Service", "LocalBusiness", "RealEstateAgent", "Product"].includes(type)) {
    base.image = img;
    if (type === "Service") Object.assign(base, { provider: { "@id": origin + "/#organization" }, areaServed: "Multan, Pakistan" });
    else if (type === "Product") base.brand = { "@type": "Brand", name: site };
    else {
      const b = (d.biz || {}) as Json;
      const tel = String(b.phone || PHONE_DEFAULT).replace(/[^\d+]/g, "");
      if (tel.length >= 5) base.telephone = tel;
      if (String(b.addr || "").trim()) base.address = { "@type": "PostalAddress", streetAddress: String(b.addr).trim() };
    }
  } else {
    base.isPartOf = { "@type": "WebSite", name: site, url: origin + "/" };
    if (ps?.kw.length) base.about = ps.kw.slice(0, 5).map((k) => ({ "@type": "Thing", name: k }));
  }
  return ldScript(base);
}

/** Custom head code from the admin: tags still holding a sample value (a "%page_title%" token or "/your-image-path/...") are dropped. */
function cleanHead(h: string): string {
  return h.replace(/<(meta|link)\b[^>]*>\s*/gi, (tag) => (/your-image-path|yourdomain|%[a-z_]+%/i.test(tag) ? "" : tag));
}

export function seoHead(d: Json, path: string, origin: string, known = true): string {
  const m = pageMeta(d, path, origin);
  const seo = (d.seo || {}) as Json;
  // One address per page: "/projects/" and "/projects" share the same canonical.
  const cpath = normPath(path);
  const url = origin + (cpath === "/" ? "/" : encodeURI(cpath));
  const isAdmin = m.robots === "noindex,nofollow" || !known;
  const out = [
    `<meta name="robots" content="${!known ? "noindex,follow" : m.robots || ROBOTS_INDEX}">`,
    `<meta property="og:site_name" content="${esc(brandName(d))}">`,
    `<meta property="og:type" content="${m.type || "website"}">`,
    `<meta property="og:title" content="${esc(m.title)}">`,
    `<meta property="og:description" content="${esc(m.desc)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    // Pages without their own picture still get one in WhatsApp / Facebook previews: the site logo.
    `<meta property="og:image" content="${esc(m.img || absImg(d.logoImg, origin) || origin + "/logo.png")}">`,
    `<meta name="twitter:card" content="${m.img ? "summary_large_image" : "summary"}">`,
  ];
  if (!isAdmin) {
    // Technical SEO tags for every public page: crawler rule for Google, language/region, social preview text,
    // publisher name, and the language alternate (one language, so the page points at itself).
    const img = m.img || absImg(d.logoImg, origin) || origin + "/logo.png";
    out.push(
      `<meta name="googlebot" content="${m.robots || ROBOTS_INDEX}">`,
      `<meta name="author" content="${esc(brandName(d))}">`,
      `<meta name="application-name" content="${esc(brandName(d))}">`,
      `<meta name="format-detection" content="telephone=no">`,
      `<meta property="og:locale" content="en_PK">`,
      `<meta name="twitter:title" content="${esc(m.title)}">`,
      `<meta name="twitter:description" content="${esc(m.desc)}">`,
      `<meta name="twitter:image" content="${esc(img)}">`,
      `<link rel="alternate" hreflang="en-PK" href="${esc(url)}">`,
      `<link rel="alternate" hreflang="x-default" href="${esc(url)}">`,
    );
    if (m.type === "article") {
      const art = (d.arts || []).find((x: Json) => x && x.pub && x.slug === safeDecode(cpath.split("/")[2] || ""));
      const pub = art ? isoDate(art.date) : undefined;
      if (pub) out.push(`<meta property="article:published_time" content="${pub}">`);
      if (art?.cat) out.push(`<meta property="article:section" content="${esc(art.cat)}">`);
    }
    const ps = pageSeoOf(d, cpath);
    if (ps?.kw.length) out.push(`<meta name="keywords" content="${esc(ps.kw.join(", "))}">`);
    out.push(`<link rel="canonical" href="${esc(url)}">`);
    out.push(`<link rel="sitemap" type="application/xml" title="Sitemap" href="${esc(origin)}/sitemap.xml">`);
    if (/^ca-pub-\d{10,20}$/.test(String(seo.ads || ""))) {
      out.push(
        `<script id="adsbygoogle-js" async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(seo.ads)}" crossorigin="anonymous"></script>`,
      );
    }
    if (typeof seo.head === "string" && seo.head.trim()) out.push(cleanHead(seo.head));
    const fp = cpath;
    if (fp === "/") out.push(...siteJsonLd(d, origin), homeFaqJsonLd(d));
    // Start downloading the first hero picture straight from the HTML head instead of waiting for the page script
    // to build the slider (improves Largest Contentful Paint). Skipped when the owner turned "hero picture first" off.
    if (fp === "/" && (d.perf as Json | undefined)?.heroPreload !== false) {
      const first = ((d.slides || []) as Json[])[0];
      const src = first && typeof first.img === "string" ? absImg(first.img, origin) : "";
      if (src) out.push(`<link rel="preload" as="image" href="${esc(src)}" fetchpriority="high">`);
    }
    out.push(breadcrumbJsonLd(d, fp, origin), articleJsonLd(d, fp, origin));
    // Your own JSON-LD (Admin > Page SEO) replaces the automatic WebPage block for that address; other blocks stay.
    if (ps?.ld.length) out.push(...ps.ld.map((o) => ldScript(o)));
    else out.push(webPageJsonLd(d, m, url, origin, ps));
    if (/^\/tools\/[^/]+$/.test(fp)) {
      const t = (d.boxes || []).find((x: Json) => slugify(String(x.title || "")) === safeDecode(fp.slice(7)));
      const info = t ? toolInfo(d, t) : null;
      if (t && info) {
        out.push(
          ldScript({
            "@context": "https://schema.org",
            "@type": "HowTo",
            name: `How to use ${String(t.title)}`,
            description: info.answer,
            step: info.steps.map((text, i) => ({ "@type": "HowToStep", position: i + 1, text })),
          }),
        );
        if (info.faqs.length)
          out.push(
            ldScript({
              "@context": "https://schema.org",
              "@type": "FAQPage",
              mainEntity: info.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
            }),
          );
      }
    }
    if (fp === "/faqs" || fp.startsWith("/faqs/")) {
      const ld = faqJsonLd(d, fp === "/faqs" ? undefined : safeDecode(fp.slice(6)));
      if (ld) out.push(`<script type="application/ld+json">${ld}</script>`);
    }
  }
  return out.filter(Boolean).join("\n");
}

/**
 * Plain, server-rendered copy of the page (heading + real text), placed inside the page container.
 * Search engines and audit tools that do not run JavaScript then see an <h1> and the page text instead of an
 * empty shell. The website script replaces this block the moment it draws the page, so visitors never see it.
 */
function staticContent(d: Json, path: string, origin: string): string {
  const segs = path.split("/").filter(Boolean).map(safeDecode);
  const [a, b] = segs;
  const site = brandName(d);
  const lines = (v: unknown): string => {
    const t = faqText(v);
    return t
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => `<p>${esc(l)}</p>`)
      .join("");
  };
  const link = (p: string, t: unknown) => `<a href="${esc(encodeURI(p))}">${esc(t)}</a>`;
  const li = (items: string[]) => (items.length ? `<ul>${items.map((x) => `<li>${x}</li>`).join("")}</ul>` : "");
  const arts = (d.arts || []).filter((x: Json) => x && x.pub && x.slug && x.title);
  const artLi = (list: Json[]) => list.map((x) => `${link("/newsflash/" + x.slug, x.title)}${x.date ? ` (${esc(isoDate(x.date) || x.date)})` : ""}${x.sum ? " - " + esc(plain(x.sum)) : ""}`);
  const copyPath = normPath(path);
  const copyHtml = (): string => {
    // Same rule as the page script: no extra text on the home page (it has its own), tool pages or single articles.
    if (copyPath === "/" || a === "tools" || (a === "newsflash" && b)) return "";
    const t = pageCopyFor(d, copyPath);
    return t ? `<section class="pgcopy">${cleanRich(t)}</section>` : "";
  };
  const wrap = (h1: string, inner: string) => `<main id="seo-static"><h1>${esc(h1)}</h1>${inner}${copyHtml()}</main>`;

  if (!segs.length) {
    const seo = (d.seo || {}) as Json;
    const tools = (d.boxes || []).filter((x: Json) => x && x.title);
    const toolLi = tools.map((x: Json) =>
      x.ext && x.extm !== "embed"
        ? esc(x.title)
        : `${link("/tools/" + slugify(String(x.title)), x.title)}${x.dis ? " - " + esc(plain(x.dis)) : ""}`,
    );
    const latest = arts.filter((x: Json) => x.home).slice(0, 6);
    const featured = (d.slides || []).filter((x: Json) => x && x.slug && x.t && (x.lk || "page") === "page");
    return wrap(
      String(seo.h1 || "").trim() || HOME_H1_DEFAULT,
      lines(d.homeIntro) +
        (toolLi.length ? `<h2>${esc(String(d.homeTxt?.tools || "").trim() || "Property tools")}</h2>${li(toolLi)}` : "") +
        (featured.length ? `<h2>Featured</h2>${li(featured.slice(0, 20).map((x: Json) => link("/featured/" + x.slug, x.t) + (x.s ? " - " + esc(plain(x.s)) : "")))}` : "") +
        (latest.length ? `<h2>${esc(String(d.homeTxt?.news || "").trim() || "Latest Newsflash")}</h2>${li(artLi(latest))}` : "") +
        `<section class="home-about">${cleanRich(String(d.homeBody || "").trim() || pageCopyFor(d, "/"))}</section>`,
    );
  }
  if (a === "featured" && b) {
    const f = (d.slides || []).find((x: Json) => x && x.slug === b && x.t);
    if (!f) return "";
    return wrap(String(f.t), (f.s ? `<p>${esc(plain(f.s))}</p>` : "") + lines(f.body));
  }
  if (a === "newsflash" && b) {
    const art = arts.find((x: Json) => x.slug === b);
    if (!art) return "";
    return wrap(String(art.title), (art.sum ? `<p>${esc(plain(art.sum))}</p>` : "") + lines(art.body));
  }
  if (a === "newsflash") return wrap("Newsflash", `<p>Latest property notices and updates summarised by ${esc(site)}.</p>` + li(artLi(arts.slice(0, 500))));
  if (a === "tools" && b) {
    const t = (d.boxes || []).find((x: Json) => slugify(String(x.title || "")) === b);
    if (!t) return "";
    const info = toolInfo(d, t);
    const extra = info
      ? `<p>${esc(info.answer)}</p><h2>How to use ${esc(t.title)}</h2><ol>${info.steps.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>` +
        (info.faqs.length ? `<h2>Frequently asked questions</h2>${info.faqs.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("")}` : "") +
        `<p>Last updated: ${esc(info.updated)}</p>`
      : "";
    return wrap(String(t.title), extra + lines(t.dis || "This tool gives estimates only. Confirm figures with the seller, your bank or a qualified property lawyer."));
  }
  if (a === "projects") {
    const pubs = publishedProjects(d);
    const p = segs[2] ? pubs.find((x: Json) => x.slug === segs[2]) : null;
    if (p) {
      return wrap(String(p.title), (p.loc ? `<p>Location: ${esc(p.loc)}</p>` : "") + (p.sum ? `<p>${esc(plain(p.sum))}</p>` : "") + lines(p.body));
    }
    const c = b ? projectCategories(d).find((x) => x.slug === b) : null;
    if (c) {
      const list = pubs.filter((x: Json) => x.cat === c.id || x.cat === c.slug || x.cat === c.name);
      return wrap(c.name, (c.sum ? `<p>${esc(c.sum)}</p>` : "") + li(list.map((x: Json) => link(projectPath(d, x), x.title))));
    }
    const byCat = projectCategories(d).map((x) => {
      const list = pubs.filter((q: Json) => q.cat === x.id);
      return `<h2>${link("/projects/" + x.slug, x.name)}</h2>${li(list.map((q: Json) => link(projectPath(d, q), q.title)))}`;
    });
    return wrap("Projects", `<p>Projects by ${esc(site)}: photos and details, grouped by category.</p>` + byCat.join(""));
  }
  if (a === "videos") {
    const v = (d.vids || []).filter((x: Json) => x && x.pub && x.url && x.title);
    const one = b ? v.find((x: Json) => x.slug === b) : null;
    if (one) return wrap(String(one.title), lines(one.desc));
    return wrap("Videos", `<p>Watch ${esc(site)} videos, played from our official channels.</p>` + li(v.slice(0, 200).map((x: Json) => (x.slug ? link("/videos/" + x.slug, x.title) : esc(x.title)))));
  }
  if (a === "gallery") return wrap("Gallery", `<p>Photo gallery from ${esc(site)}.</p>`);
  if (a === "doc") {
    const docs = (d.docs || []).filter((x: Json) => x && x.name);
    return wrap("Documents", `<p>Property checklists and document templates from ${esc(site)}.</p>` + li(docs.map((x: Json) => esc(x.name))));
  }
  if (a === "faqs") {
    const qs = (d.faqs || []).filter((x: Json) => x && x.pub !== false && x.hide !== true && String(x.q || "").trim() && faqText(x.a));
    const only = b
      ? (d.faqs || []).filter((x: Json) => x && x.pub !== false && x.slug === b && String(x.q || "").trim() && faqText(x.a))
      : qs;
    const list = (b ? only : qs).slice(0, 60);
    return wrap(
      b && only.length === 1 ? String(only[0].q) : "FAQs",
      `<p>Answers to frequently asked questions from ${esc(site)}.</p>` +
        list.map((x: Json) => `<h2>${esc(String(x.q))}</h2>${lines(x.a)}`).join("") +
        (b ? "" : li((d.faqs || []).filter((x: Json) => x && x.pub !== false && x.hide === true && x.slug && String(x.q || "").trim() && faqText(x.a)).slice(0, 200).map((x: Json) => link("/faqs/" + x.slug, x.q)))),
    );
  }
  const pg = (d.pages || []).find((x: Json) => x && x.slug === a && x.pub);
  if (pg) {
    if (pg.kind === "link" || pg.kind === "zip") return wrap(String(pg.title || pg.slug), `<p>${esc(site)} - ${esc(String(pg.title || pg.slug))}.</p>`);
    return wrap(String(pg.title || pg.slug), lines(pg.body));
  }
  return "";
}

const DEFAULT_TAGS =
  '<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1">\n<meta property="og:type" content="website">\n<meta property="og:title" content="DHA Multan Plot Updates, Charges &amp; Free Tools | DHAMULTAN">\n<meta property="og:description" content="DHA Multan development charges, relief scheme 2026 updates and plot prices. Free calculators, property news and guides for plot owners in Multan.">\n<meta name="twitter:card" content="summary">';

/**
 * Optional: set the CANONICAL_HOST variable in Cloudflare (for example www.dhamultan.online) and every
 * request on any other host (such as the bare dhamultan.online) is redirected there with a 301, so Google
 * only ever sees one version of each page. Leave it unset to turn this off.
 */
export function hostRedirect(request: Request): Response | null {
  const want = String(globalThis.process?.env?.CANONICAL_HOST || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/+$/, "");
  const url = new URL(request.url);
  if (!want) {
    // No CANONICAL_HOST set: "www.example.com" is sent to "example.com" with a 301, so Google never sees two copies of the site.
    if (url.hostname.startsWith("www.") && url.hostname.split(".").length >= 3 && !/\.(workers|pages)\.dev$/.test(url.hostname)) {
      url.protocol = "https:";
      url.hostname = url.hostname.slice(4);
      return Response.redirect(url.toString(), 301);
    }
    return null;
  }
  if (!/^[a-z0-9.-]+(:\d+)?$/.test(want)) return null;
  if (url.host.toLowerCase() === want || url.hostname === "localhost") return null;
  url.protocol = "https:";
  url.host = want;
  return Response.redirect(url.toString(), 301);
}

/**
 * Tool pages (/tools/...) must not carry an incomplete "Software App" structured-data block: search tools flag it as
 * invalid (it needs a price and real ratings/reviews). Any JSON-LD block of an application type is removed from
 * those pages, wherever it comes from (custom head code, saved site data). Other structured data is left untouched.
 */
const APP_LD_RE = /"@type"\s*:\s*(?:\[[^\]]*)?"(?:SoftwareApplication|WebApplication|MobileApplication)"/;
export function stripAppSchema(html: string): string {
  return html.replace(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>\s*/gi, (all, body: string) =>
    APP_LD_RE.test(body) ? "" : all,
  );
}

let bootMemo: { key: string; view: Json; boot: string; ver: string } | null = null;

/**
 * The visitor copy of the site (published content) and its JSON text, built once per saved version and reused by
 * every request on this Worker instance (stringifying up to ~1.9 MB on each page view is what costs CPU time).
 */
async function getBoot(): Promise<{ site: Awaited<ReturnType<typeof readSiteCached>>; locked: boolean; view: Json; boot: string; ver: string }> {
  let site: Awaited<ReturnType<typeof readSiteCached>> = null;
  try {
    site = await readSiteCached();
  } catch (e) {
    console.error("could not read site data", e);
  }
  // Once ADMIN_KEY is set, the HTML only ever carries the published copy of the site (no drafts); the admin
  // page then loads the full copy itself, sending the key (a page navigation cannot carry it).
  const locked = adminKeyConfigured();
  if (!site?.data) return { site, locked, view: null, boot: "", ver: "" };
  const key = site.savedAt + "|" + (locked ? 1 : 0);
  if (!bootMemo || bootMemo.key !== key) {
    const base: Json = locked ? publicView(site.data) : site.data;
    // Each tool gets its generated answer / how-to / FAQs / date, so the page script shows exactly what crawlers read.
    const withInfo: Json = Array.isArray(base?.boxes) ? { ...base, boxes: base.boxes.map((b: Json) => (b && b.title ? { ...b, info: toolInfo(base, b) } : b)) } : base;
    // Built-in page text (src/lib/backend/page-copy.ts): the page script shows the same text that is written into the HTML.
    const v: Json = { ...withInfo, pageCopyDef: PAGE_COPY_DEFAULT };
    const boot = JSON.stringify({ data: v, savedAt: site.savedAt })
      .replace(/</g, "\\u003c")
      .replace(/\u2028/g, "\\u2028")
      .replace(/\u2029/g, "\\u2029");
    bootMemo = { key, view: v, boot, ver: String(site.savedAt).replace(/[^0-9a-z]/gi, "") + (locked ? "l" : "u") + "-" + boot.length.toString(36) };
  }
  return { site, locked, view: bootMemo.view, boot: bootMemo.boot, ver: bootMemo.ver };
}

/**
 * The site's published content used to be written into every page as a block of up to ~1.9 MB of JSON, which made
 * the real text a tiny share of each page (a "low text-HTML ratio"). It now comes as a small script file,
 * /boot.js?v=<version>, loaded right before the website script and cached by the browser. The page reads it
 * exactly as it read the inline block, so the visitor still gets the content on the first paint.
 */
export async function serveBootJs(request: Request): Promise<Response> {
  const { view, boot, ver } = await getBoot();
  if (!view) return new Response("Not found", { status: 404 });
  const asked = new URL(request.url).searchParams.get("v");
  return new Response(request.method === "HEAD" ? null : `window.__SITE_BOOT=${boot};`, {
    headers: {
      "content-type": "text/javascript; charset=utf-8",
      // Only a request for the current version is cached for long; an old address is always answered fresh.
      "cache-control": asked === ver ? "public, max-age=31536000, immutable" : "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

function canonicalOrigin(url: URL): string {
  const want = String(globalThis.process?.env?.CANONICAL_HOST || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/+$/, "");
  if (!want || !/^[a-z0-9.-]+(:\d+)?$/.test(want) || url.hostname === "localhost") return url.origin;
  return "https://" + want;
}

export async function renderSite(request: Request): Promise<Response> {
  const moved = hostRedirect(request);
  if (moved) return moved;
  const url = new URL(request.url);
  // When CANONICAL_HOST is set, canonical and social URLs always use that host (even on previews or the bare domain).
  const origin = canonicalOrigin(url);
  const path = url.pathname;
  let html = siteHtml;
  const isAdmin = path === "/admin" || path.startsWith("/admin/");
  const { locked, view, ver: bootVer } = await getBoot();
  // Unknown addresses get a real 404 status (only when the site data could be read, so a database hiccup never 404s real pages).
  const known = !view || isKnownPath(view, path);

  html = html.replace(
    "</title>",
    '</title>\n<link rel="icon" href="/favicon.ico?v=3" sizes="any">\n<link rel="icon" type="image/png" sizes="192x192" href="/favicon.png?v=3">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=3">',
  );
  // The plain-text copy of the page is for search engines and browsers without JavaScript. Visitors never see it flash
  // before the website draws itself: it is visually hidden (still in the HTML), and shown again when scripts are off.
  // The data and script files are also preloaded so they download side by side instead of one after the other.
  const preload =
    (appSplit.ver ? `<link rel="preload" as="script" href="/app.js?v=${appSplit.ver}">\n` : "") +
    (view && !(locked && isAdmin) ? `<link rel="preload" as="script" href="/boot.js?v=${bootVer}">\n` : "");
  html = html.replace(
    "</title>",
    () =>
      "</title>\n" +
      preload +
      "<style>#seo-static{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}</style>\n" +
      "<noscript><style>#seo-static{position:static;width:auto;height:auto;overflow:visible;clip:auto;white-space:normal}</style></noscript>",
  );
  if (view) {
    const m: Meta = known ? pageMeta(view, path, origin) : { title: "Page not found | " + String(view.title || "DHAMULTAN"), desc: "", robots: "noindex,follow" };
    html = html
      .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(m.title)}</title>`)
      .replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${esc(m.desc)}">`)
      .replace("<!--SEO-HEAD-->", () => seoHead(view, path, origin, known))
      .replace("<body>", () => "<body>" + (known && !isAdmin ? crawlNav(view) : ""))
      .replace('<div class="frame" id="frame"></div>', () => `<div class="frame" id="frame">${known && !isAdmin ? staticContent(view, path, origin) : ""}</div>`);
    // The locked admin page gets no embedded copy at all: it fetches the full site with the key.
    // Everyone else gets the content as a cached script file, loaded just before the website script.
    const bootTag = locked && isAdmin ? "" : `<script src="/boot.js?v=${bootVer}"></script>\n`;
    html = html.replace("<!--SITE-DATA-->", "");
    html = html.includes('<script src="/app.js?v=')
      ? html.replace('<script src="/app.js?v=', () => bootTag + '<script src="/app.js?v=')
      : html.replace("</body>", () => bootTag + "</body>");
  } else {
    html = html.replace("<!--SEO-HEAD-->", isAdmin ? '<meta name="robots" content="noindex,nofollow">' : DEFAULT_TAGS);
    // Even before any site data is saved, the page must have a heading and real text for search engines.
    if (!isAdmin)
      html = html.replace(
        '<div class="frame" id="frame"></div>',
        () =>
          `<div class="frame" id="frame"><main id="seo-static"><h1>${esc(HOME_H1_DEFAULT)}</h1>${cleanRich(PAGE_COPY_DEFAULT["/"] || "")}<ul><li><a href="/newsflash">Newsflash</a></li><li><a href="/projects">Projects</a></li><li><a href="/doc">Documents</a></li><li><a href="/faqs">FAQs</a></li><li><a href="/contact">Contact</a></li></ul></main></div>`,
      );
  }

  if (path === "/tools" || path.startsWith("/tools/")) html = stripAppSchema(html);

  const headers: Record<string, string> = {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-cache",
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
    "permissions-policy": "camera=(), microphone=(), geolocation=()",
    // Blocks clickjacking (the admin panel cannot be framed by other sites) and <base>/<object>/form
    // hijacking. Scripts and styles are intentionally not restricted: the site relies on inline code,
    // Google Fonts, AdSense and video embeds.
    "content-security-policy": "base-uri 'self'; object-src 'none'; form-action 'self'; frame-ancestors 'self'",
    "x-frame-options": "SAMEORIGIN",
  };
  if (isAdmin) headers["x-robots-tag"] = "noindex, nofollow";
  else if (!known) headers["x-robots-tag"] = "noindex";
  return new Response(request.method === "HEAD" ? null : html, { status: known ? 200 : 404, headers });
}

export async function renderSitemap(request: Request): Promise<Response> {
  const moved = hostRedirect(request);
  if (moved) return moved;
  const origin = canonicalOrigin(new URL(request.url));
  const site = await readSiteCached().catch(() => null);
  const d = (site?.data ? (adminKeyConfigured() ? publicView(site.data) : site.data) : {}) as Json;
  // Date the site content was last saved: the honest "last modified" for pages that have no date of their own.
  const savedDate = site?.savedAt && Number(site.savedAt) > 1e11 ? new Date(Number(site.savedAt)).toISOString().slice(0, 10) : undefined;
  type Entry = { lastmod?: string | undefined; freq: string; prio: string; imgs: { loc: string; title?: string }[] };
  const entries = new Map<string, Entry>();
  const add = (p: string, freq = "monthly", prio = "0.6", lastmod?: string, imgs: (string | { loc: string; title?: string })[] = []) => {
    if (entries.has(p)) return;
    const list: { loc: string; title?: string }[] = [];
    for (const im of imgs) {
      const o = typeof im === "string" ? { loc: im } : im;
      const loc = absImg(o.loc, origin);
      if (loc && !list.some((x) => x.loc === loc)) list.push({ ...o, loc });
    }
    entries.set(p, { lastmod, freq, prio, imgs: list.slice(0, 20) });
  };
  const newest = (list: Json[]): string | undefined =>
    list.map((x) => isoDate(x?.date)).filter(Boolean).sort().pop() as string | undefined;
  const pubArts = (d.arts || []).filter((a: Json) => a && a.pub && a.slug);
  const lastNews = newest(pubArts) || savedDate;
  const slideImgs = ((d.slides || []) as Json[]).map((x) => x?.img).filter((u) => typeof u === "string" && u);
  add("/", "daily", "1.0", lastNews, [d.logoImg, ...slideImgs.slice(0, 5)].filter(Boolean));
  add("/newsflash", "daily", "0.9", lastNews, pubArts.slice(0, 10).map((a: Json) => ({ loc: a.img, title: String(a.title || "") })));
  add("/doc", "monthly", "0.7", savedDate);
  // Listing pages now carry real text, so they are always listed (even before the first project is published).
  for (const pth of projectSitemapPaths(d)) add(pth, pth === "/projects" ? "weekly" : "monthly", pth === "/projects" ? "0.8" : "0.7", savedDate);
  if ((d.vids || []).some((v: Json) => v && v.pub && v.url)) add("/videos", "weekly", "0.6", savedDate);
  if ((d.gal || []).some((g: Json) => g && g.pub && g.img)) add("/gallery", "weekly", "0.5", savedDate, (d.gal || []).filter((g: Json) => g && g.pub && g.img).map((g: Json) => ({ loc: g.img, title: String(g.alt || g.t || "") })));
  if ((d.faqs || []).some((f: Json) => f && f.pub !== false && f.hide !== true && String(f.q || "").trim() && faqText(f.a))) add("/faqs", "weekly", "0.8", savedDate);
  for (const f of d.faqs || []) if (f && f.pub !== false && f.hide === true && f.slug && String(f.q || "").trim() && faqText(f.a)) add("/faqs/" + f.slug, "monthly", "0.5", savedDate);
  for (const b of d.boxes || []) if (b.title && !(b.ext && b.extm !== "embed")) add("/tools/" + slugify(String(b.title)), "monthly", "0.9", savedDate);
  for (const a of pubArts) add("/newsflash/" + a.slug, "weekly", "0.8", isoDate(a.date) || savedDate, [{ loc: a.img, title: String(a.title || "") }]);
  for (const v of d.vids || []) if (v.pub && v.slug) add("/videos/" + v.slug, "monthly", "0.5", isoDate(v.date) || savedDate, [{ loc: v.thumb, title: String(v.title || "") }]);
  for (const f of d.slides || []) if ((f.lk || "page") === "page" && f.slug && String(f.t || "").trim()) add("/featured/" + f.slug, "monthly", "0.6", savedDate, [{ loc: f.img, title: String(f.t || "") }]);
  for (const p of publishedProjects(d)) add(projectPath(d, p), "monthly", "0.6", savedDate, [projectCover(p), ...((Array.isArray(p.imgs) ? p.imgs : []) as string[])]);
  // About, Contact, policies and other text pages
  for (const p of d.pages || []) if (p && p.pub && p.kind !== "link" && p.slug) add("/" + p.slug, ["about", "contact"].includes(p.slug) ? "monthly" : "yearly", ["about", "contact"].includes(p.slug) ? "0.6" : "0.3", savedDate);
  const body = [...entries]
    .map(([pth, e]) => {
      const imgs = e.imgs
        .map((im) => `<image:image><image:loc>${esc(im.loc)}</image:loc>${im.title ? `<image:title>${esc(im.title.slice(0, 200))}</image:title>` : ""}</image:image>`)
        .join("");
      return `  <url><loc>${esc(origin + encodeURI(pth))}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ""}<changefreq>${e.freq}</changefreq><priority>${e.prio}</priority>${imgs}</url>`;
    })
    .join("\n");
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' +
    body +
    "\n</urlset>\n";
  return new Response(request.method === "HEAD" ? null : xml, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=600" } });
}

/** robots.txt is built per request so the Sitemap line always carries the live domain. */
export function renderRobots(request: Request): Response {
  const moved = hostRedirect(request);
  if (moved) return moved;
  const origin = new URL(request.url).origin;
  const body = ["User-agent: *", "Allow: /", "Disallow: /admin", "", `Sitemap: ${origin}/sitemap.xml`, ""].join("\n");
  return new Response(request.method === "HEAD" ? null : body, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}

/**
 * /llms.txt: a short markdown guide for AI crawlers (site summary + links to the main published pages).
 * Built per request from the published site so the links always carry the live domain.
 */
export async function renderLlms(request: Request): Promise<Response> {
  const moved = hostRedirect(request);
  if (moved) return moved;
  const origin = new URL(request.url).origin;
  const site = await readSiteCached().catch(() => null);
  const d = (site?.data ? (adminKeyConfigured() ? publicView(site.data) : site.data) : {}) as Json;
  const name = brandName(d);
  const seo = (d.seo || {}) as Json;
  const summary = String(seo.desc || "").trim() || HOME_DESC;
  const line = (t: unknown, p: string, note?: string) => {
    const label = String(t || "").replace(/[\[\]\r\n]+/g, " ").trim() || p;
    const n = note ? `: ${String(note).replace(/\s+/g, " ").trim().slice(0, 140)}` : "";
    return `- [${label}](${origin}${encodeURI(p)})${n}`;
  };
  const out: string[] = [`# ${name}`, "", `> ${summary}`, "", `${name} is an independent information website. It is not the official DHA Multan website and does not sell plots. Confirm important details with the society office.`, "", "## Main pages", ""];
  out.push(line("Home", "/", "Property tools, latest Newsflash and guides"));
  out.push(line("Newsflash", "/newsflash", "Summaries of public notices, with links to the issuing source"));
  if ((d.faqs || []).some((f: Json) => f && f.pub !== false && f.hide !== true && String(f.q || "").trim() && faqText(f.a))) out.push(line("FAQs", "/faqs", "Answers to common questions"));
  out.push(line("Documents", "/doc", "Property checklists and document templates"));
  if ((d.vids || []).some((v: Json) => v && v.pub && v.url)) out.push(line("Videos", "/videos"));
  if ((d.gal || []).some((g: Json) => g && g.pub && g.img)) out.push(line("Gallery", "/gallery"));
  const tools = (d.boxes || []).filter((b: Json) => b && b.title && !(b.ext && b.extm !== "embed"));
  if (tools.length) {
    out.push("", "## Calculators and tools", "");
    for (const b of tools.slice(0, 30)) out.push(line(b.title, "/tools/" + slugify(String(b.title)), plain(b.dis).slice(0, 120)));
  }
  const arts = (d.arts || []).filter((x: Json) => x && x.pub && x.slug).slice(0, 30);
  if (arts.length) {
    out.push("", "## Latest Newsflash articles", "");
    for (const a of arts) out.push(line(a.title, "/newsflash/" + a.slug, a.sum));
  }
  const pages = (d.pages || []).filter((p: Json) => p && p.pub && p.kind !== "link" && p.slug);
  if (pages.length) {
    out.push("", "## About and policies", "");
    for (const p of pages) out.push(line(p.title, "/" + p.slug));
  }
  out.push("", "## Optional", "", `- [Sitemap](${origin}/sitemap.xml)`, "");
  return new Response(request.method === "HEAD" ? null : out.join("\n"), {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}
