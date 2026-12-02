// Serves the website's single-page app with its published content and search-engine tags
// already inside the HTML, so visitors and Google see the right page immediately.
import siteHtml from "@/legacy/site.html?raw";
import { categoryCover, projectCategories, projectCover, projectPath, projectSitemapPaths, publishedProjects } from "./projects.server";
import { adminKeyConfigured } from "./auth.server";
import { publicView, readSiteCached } from "./site-data.server";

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
  if (/^https?:\/\//.test(s)) return s;
  if (s.startsWith("/")) return origin + s;
  return "";
}

const HOME_KEYWORDS = "DHA Multan Development Charges & Plot Owners";
const HOME_DESC =
  "DHA Multan development charges, relief scheme 2026 updates and plot prices. Free calculators, property news and guides for plot owners in Multan.";

type Meta = { title: string; desc: string; type?: string | undefined; img?: string | undefined; robots?: string | undefined };


/** Address part of a tool box ("Transfer Fee" -> "transfer-fee"); same rule as the website script. */
const toolSlug = (b: Json): string => slugify(String(b?.title || ""));

/** Real tool box for /tools/<slug> (boxes that only link to another website are not pages of this site). */
const findTool = (d: Json, slug: string): Json | undefined => (d.boxes || []).find((x: Json) => x && toolSlug(x) === slug);

/** Pulls readable text out of a tool's HTML code: first heading, paragraph-style sentences, and all headings. */
function toolFacts(b: Json): { h1: string; lead: string; heads: string[]; paras: string[] } {
  const code = String(b?.code || "")
    .replace(/<(script|style|svg|noscript)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
  const grab = (re: RegExp, max: number): string[] => {
    const out: string[] = [];
    let m: RegExpExecArray | null;
    while ((m = re.exec(code)) && out.length < max) {
      const t = plain(m[1]!.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")).trim();
      if (t.length > 2 && !out.includes(t)) out.push(t);
    }
    return out;
  };
  const heads = grab(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi, 12);
  const paras = grab(/<(?:p|li)[^>]*>([\s\S]*?)<\/(?:p|li)>/gi, 20).filter((t) => t.length > 25);
  const metaDesc = /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i.exec(code)?.[1];
  return { h1: heads[0] || "", lead: (metaDesc || paras[0] || "").trim(), heads, paras };
}

/** Title / description of a tool page: the admin's own fields first, then what the tool itself says, the disclaimer last. */
function toolSeo(b: Json): { name: string; desc: string } {
  const f = toolFacts(b);
  const name = String(b.seoTitle || "").trim() || String(b.title || "Tool");
  const desc = (String(b.seoDesc || "").trim() || f.lead || plain(b.about) || String(b.dis || "")).replace(/\s+/g, " ").slice(0, 155);
  return { name, desc };
}

/** YouTube id from a pasted link or embed code (used for the video's picture in Google and WhatsApp previews). */
function ytId(u: unknown): string {
  const m = /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/.exec(String(u || ""));
  return m ? m[1]! : /^[\w-]{11}$/.test(String(u || "").trim()) ? String(u).trim() : "";
}
const videoThumb = (v: Json, origin: string): string => absImg(v.thumb, origin) || (ytId(v.url) ? `https://i.ytimg.com/vi/${ytId(v.url)}/hqdefault.jpg` : "");
const isGuideVid = (v: Json): boolean => !!v && !!v.pub && !!v.guide && !!v.slug && !!String(v.url || "").trim();
const isPlainVid = (v: Json): boolean => !!v && !!v.pub && !v.guide && !!String(v.url || "").trim();
const guideVid = (d: Json, slug: string | undefined): Json | undefined => (d.vids || []).find((x: Json) => isGuideVid(x) && x.slug === slug);
const vidSeo = (v: Json): { name: string; desc: string } => ({
  name: String(v.seoTitle || "").trim() || String(v.title || "Video"),
  desc: (String(v.seoDesc || "").trim() || plain(v.desc)).replace(/\s+/g, " ").slice(0, 155),
});

/** Only the tool's real page has an address of its own; /tools/<tool>/admin and other tabs stay out of search. */
const isToolMain = (path: string): boolean => /^\/tools\/[^/]+$/.test(normPath(path));

function pageMeta(d: Json, path: string, origin: string): Meta {
  const title = String(d.title || "Maskan Estates");
  const seo = (d.seo || {}) as Json;
  const tpl = (t: string) => String(seo.tpl || "%page% | %site%").replace("%page%", t).replace("%site%", title);
  // Home title: admin field if set, else site name + keywords when the name alone is too short (ideal: 50-60 characters).
  const homeTitle = String(seo.home || "").trim() || (title.length >= 50 ? title : `${title} | ${HOME_KEYWORDS}`);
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
    return { ...def, title: tpl("Projects"), desc: `Projects by ${title}: photos and details, grouped by category.` };
  }
  if (a === "guide" && b) {
    const v = guideVid(d, b);
    if (v) {
      const vs = vidSeo(v);
      return { title: tpl(vs.name), desc: vs.desc || def.desc, type: "video.other", img: videoThumb(v, origin) || def.img };
    }
  }
  if (a === "guide") return { ...def, title: tpl("Guide"), desc: `Step-by-step video guides for DHA Multan plot owners and buyers from ${title}.` };
  if (a === "videos" && b) {
    const v = (d.vids || []).find((x: Json) => x.slug === b);
    if (v) { const vs = vidSeo(v); return { title: tpl(vs.name), desc: vs.desc || def.desc, type: "video.other", img: videoThumb(v, origin) || def.img }; }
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
    const t = findTool(d, b);
    if (t) {
      const ts = toolSeo(t);
      const m: Meta = { ...def, title: tpl(ts.name), desc: ts.desc || def.desc, img: absImg(t.seoImg, origin) || def.img };
      // Sub-pages such as /tools/<tool>/admin are private tabs, never for search results.
      if (segs.length > 2) m.robots = "noindex,nofollow";
      return m;
    }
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

const STATIC_PAGES = ["newsflash", "projects", "doc", "videos", "guide", "gallery", "faqs"];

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
  if (a === "guide" && n === 2) return !!guideVid(d, b);
  if (a === "featured" && n === 2) return (d.slides || []).some((x: Json) => x && x.slug === b);
  if (a === "faqs" && n === 2) {
    const ok = new Set((d.faqCats || []).filter((x: Json) => x && x.pub !== false).map((x: Json) => String(x.id)));
    return (d.faqs || []).some(
      (f: Json) => f && f.hide === true && f.pub !== false && f.slug === b && ok.has(String(f.cat)) && String(f.q || "").trim() && faqText(f.a),
    );
  }
  if (a === "tools" && (n === 2 || n === 3)) return !!findTool(d, b!);
  return false;
}

/** Brand schema for the home page: tells Google the site's name, logo and address. */
function siteJsonLd(d: Json, origin: string): string[] {
  const name = String(d.title || "Maskan Estates");
  const logo = absImg(d.logoImg, origin) || origin + "/logo.png";
  const desc = String(d.seo?.desc || "").trim();
  const orgId = origin + "/#organization";
  // Real contact details entered in the admin (Website SEO > Business & contact details).
  const b = (d.biz || {}) as Json;
  const addr = String(b.addr || "").trim();
  const tel = String(b.phone || "").replace(/[^\d+]/g, "");
  const email = String(b.email || "").trim();
  const same = [b.fb, b.ig, b.yt, b.li, b.x].map((u) => String(u || "").trim()).filter((u) => /^https?:\/\/[^\s"<>]+$/.test(u));
  const contact = {
    ...(addr ? { address: { "@type": "PostalAddress", streetAddress: addr } } : {}),
    ...(tel.length >= 5 ? { telephone: tel } : {}),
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
  } else if (a === "guide" && segs.length === 2) {
    const v = guideVid(d, b);
    if (!v) return "";
    trail.push(["Guide", "/guide"], [vidSeo(v).name, "/guide/" + b]);
  } else if (a === "videos" && segs.length === 2) {
    const v = (d.vids || []).find((x: Json) => x && x.pub && x.slug === b);
    if (!v) return "";
    trail.push(["Videos", "/videos"], [String(v.title), "/videos/" + b]);
  } else if (a === "tools" && segs.length === 2) {
    const t = findTool(d, b!);
    if (!t) return "";
    trail.push([toolSeo(t).name, "/tools/" + b]);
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
    publisher: { "@type": "Organization", name: String(d.title || "Maskan Estates"), url: origin + "/" },
  });
}

/** Guide video pages: VideoObject schema (name, description, picture, embed address). */
function videoJsonLd(d: Json, path: string, origin: string): string {
  const segs = normPath(path).split("/").filter(Boolean).map(safeDecode);
  if (segs[0] !== "guide" || segs.length !== 2) return "";
  const v = guideVid(d, segs[1]);
  if (!v) return "";
  const vs = vidSeo(v);
  const thumb = videoThumb(v, origin);
  const id = ytId(v.url);
  const up = isoDate(v.date);
  if (!thumb) return "";
  return ldScript({
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: vs.name,
    description: vs.desc || vs.name,
    thumbnailUrl: [thumb],
    ...(up ? { uploadDate: up } : {}),
    ...(id ? { embedUrl: `https://www.youtube-nocookie.com/embed/${id}` } : {}),
    mainEntityOfPage: origin + "/guide/" + encodeURI(segs[1]!),
  });
}

/** Tool pages: tells Google the page is a free web tool (schema.org WebApplication). */
function toolJsonLd(d: Json, path: string, origin: string): string {
  if (!isToolMain(path)) return "";
  const t = findTool(d, safeDecode(normPath(path).slice(7)));
  if (!t || (t.ext && t.extm !== "embed")) return "";
  const ts = toolSeo(t);
  const img = absImg(t.seoImg, origin) || absImg(d.seo?.og, origin);
  return ldScript({
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: ts.name,
    description: ts.desc,
    url: origin + encodeURI(normPath(path)),
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any (web browser)",
    inLanguage: "en",
    offers: { "@type": "Offer", price: "0", priceCurrency: "PKR" },
    isPartOf: { "@id": origin + "/#website" },
    ...(img ? { image: img } : {}),
  });
}

/** Text of a tool page for visitors and bots without JavaScript (the tool itself runs inside an iframe). */
function toolArticle(d: Json, path: string): string {
  if (!isToolMain(path)) return "";
  const t = findTool(d, safeDecode(normPath(path).slice(7)));
  if (!t) return "";
  const f = toolFacts(t);
  const ts = toolSeo(t);
  const about = String(t.about || "").split(/\n{2,}/).map((x) => x.trim()).filter(Boolean);
  const paras = about.length ? about : f.paras.slice(0, 8);
  const heads = f.heads.slice(1, 9);
  const body = [
    `<h1>${esc(ts.name)}</h1>`,
    ts.desc ? `<p>${esc(ts.desc)}</p>` : "",
    ...paras.map((x) => `<p>${esc(x)}</p>`),
    heads.length ? `<ul>${heads.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "",
    t.dis ? `<p>${esc(t.dis)}</p>` : "",
  ].join("");
  return `<noscript><article>${body}</article></noscript>`;
}

/**
 * Plain links to the main pages, placed in <noscript>. The website draws its own menu with
 * JavaScript, so crawlers and link-preview bots that do not run scripts still find every page.
 */
function crawlNav(d: Json): string {
  const links: [string, string][] = [["Home", "/"], ["Newsflash", "/newsflash"], ["Projects", "/projects"]];
  for (const c of projectCategories(d)) links.push([c.name, "/projects/" + c.slug]);
  links.push(["Documents", "/doc"]);
  for (const b of d.boxes || []) if (b && b.title && !(b.ext && b.extm !== "embed")) links.push([toolSeo(b).name, "/tools/" + toolSlug(b)]);
  if ((d.vids || []).some(isPlainVid)) links.push(["Videos", "/videos"]);
  const gv = (d.vids || []).filter(isGuideVid);
  if (gv.length) links.push(["Guide", "/guide"], ...gv.slice(0, 40).map((v: Json): [string, string] => [vidSeo(v).name, "/guide/" + v.slug]));
  if ((d.gal || []).some((g: Json) => g && g.pub && g.img)) links.push(["Gallery", "/gallery"]);
  if ((d.faqs || []).some((f: Json) => f && f.pub !== false && f.hide !== true && String(f.q || "").trim() && faqText(f.a))) links.push(["FAQs", "/faqs"]);
  for (const p of d.pages || []) if (p && p.pub && p.kind !== "link" && p.slug) links.push([String(p.title || p.slug), "/" + p.slug]);
  for (const p of publishedProjects(d)) links.push([String(p.title), projectPath(d, p)]);
  for (const a of (d.arts || []).filter((x: Json) => x && x.pub && x.slug).slice(0, 25)) links.push([String(a.title), "/newsflash/" + a.slug]);
  const li = links.slice(0, 120).map(([t, u]) => `<li><a href="${esc(encodeURI(u))}">${esc(t)}</a></li>`);
  return `<noscript><nav aria-label="Site pages"><ul>${li.join("")}</ul></nav></noscript>`;
}

function seoHead(d: Json, path: string, origin: string, known = true): string {
  const m = pageMeta(d, path, origin);
  const seo = (d.seo || {}) as Json;
  // One address per page: "/projects/" and "/projects" share the same canonical.
  const cpath = normPath(path);
  const vslug = /^\/videos\/([^/]+)$/.exec(cpath)?.[1];
  const gcopy = vslug && guideVid(d, safeDecode(vslug)) ? "/guide/" + vslug : "";
  const url = origin + (cpath === "/" ? "/" : encodeURI(gcopy || cpath));
  const isAdmin = m.robots === "noindex,nofollow" || !known;
  const out = [
    `<meta name="robots" content="${!known ? "noindex,follow" : m.robots || "index,follow,max-image-preview:large"}">`,
    `<meta property="og:site_name" content="${esc(d.title)}">`,
    `<meta property="og:type" content="${m.type || "website"}">`,
    `<meta property="og:title" content="${esc(m.title)}">`,
    `<meta property="og:description" content="${esc(m.desc)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    // Pages without their own picture still get one in WhatsApp / Facebook previews: the site logo.
    `<meta property="og:image" content="${esc(m.img || absImg(d.logoImg, origin) || origin + "/logo.png")}">`,
    `<meta name="twitter:card" content="${m.img ? "summary_large_image" : "summary"}">`,
  ];
  if (!isAdmin) {
    out.push(`<link rel="canonical" href="${esc(url)}">`);
    if (/^ca-pub-\d{10,20}$/.test(String(seo.ads || ""))) {
      out.push(
        `<script id="adsbygoogle-js" async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(seo.ads)}" crossorigin="anonymous"></script>`,
      );
    }
    if (typeof seo.head === "string" && seo.head.trim()) out.push(seo.head);
    const fp = cpath;
    if (fp === "/") out.push(...siteJsonLd(d, origin), homeFaqJsonLd(d));
    // Start downloading the first hero picture straight from the HTML head instead of waiting for the page script
    // to build the slider (improves Largest Contentful Paint). Skipped when the owner turned "hero picture first" off.
    if (fp === "/" && (d.perf as Json | undefined)?.heroPreload !== false) {
      const first = ((d.slides || []) as Json[])[0];
      const src = first && typeof first.img === "string" ? absImg(first.img, origin) : "";
      if (src) out.push(`<link rel="preload" as="image" href="${esc(src)}" fetchpriority="high">`);
    }
    out.push(breadcrumbJsonLd(d, fp, origin), articleJsonLd(d, fp, origin), toolJsonLd(d, fp, origin), videoJsonLd(d, fp, origin));
    if (fp === "/faqs" || fp.startsWith("/faqs/")) {
      const ld = faqJsonLd(d, fp === "/faqs" ? undefined : safeDecode(fp.slice(6)));
      if (ld) out.push(`<script type="application/ld+json">${ld}</script>`);
    }
  }
  return out.filter(Boolean).join("\n");
}

const DEFAULT_TAGS =
  '<meta name="robots" content="index,follow,max-image-preview:large">\n<meta property="og:type" content="website">\n<meta property="og:title" content="DHA Multan Development Charges &amp; Plot Owners | Dhamultan">\n<meta property="og:description" content="DHA Multan development charges, relief scheme 2026 updates and plot prices. Free calculators, property news and guides for plot owners in Multan.">\n<meta name="twitter:card" content="summary">';

/**
 * Optional: set the CANONICAL_HOST variable in Cloudflare (for example www.dhamultan.online) and every
 * request on any other host (such as the bare dhamultan.online) is redirected there with a 301, so Google
 * only ever sees one version of each page. Leave it unset to turn this off.
 */
export function hostRedirect(request: Request): Response | null {
  const want = String(globalThis.process?.env?.CANONICAL_HOST || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/+$/, "");
  if (!want || !/^[a-z0-9.-]+(:\d+)?$/.test(want)) return null;
  const url = new URL(request.url);
  if (url.host.toLowerCase() === want || url.hostname === "localhost") return null;
  url.protocol = "https:";
  url.host = want;
  return Response.redirect(url.toString(), 301);
}

let bootMemo: { key: string; view: Json; boot: string } | null = null;

function cacheControl(view: Json, cacheable: boolean): string {
  const raw = Number((view?.perf as Json | undefined)?.edgeCache);
  const sec = Number.isFinite(raw) ? Math.max(0, Math.min(3600, Math.floor(raw))) : 60;
  return cacheable && sec > 0 ? `public, max-age=0, s-maxage=${sec}, stale-while-revalidate=300` : "no-cache";
}

export async function renderSite(request: Request): Promise<Response> {
  const moved = hostRedirect(request);
  if (moved) return moved;
  const url = new URL(request.url);
  const origin = url.origin;
  const path = url.pathname;
  let html = siteHtml;
  let site: Awaited<ReturnType<typeof readSiteCached>> = null;
  try {
    site = await readSiteCached();
  } catch (e) {
    console.error("could not read site data", e);
  }
  const isAdmin = path === "/admin" || path.startsWith("/admin/");
  // Once ADMIN_KEY is set, the HTML only ever carries the published copy of the site (no drafts); the admin
  // page then loads the full copy itself, sending the key (a page navigation cannot carry it).
  const locked = adminKeyConfigured();
  // The visitor copy of the site and its JSON text are built once per saved version and reused by every
  // visitor on this Worker instance (stringifying up to ~1.9 MB on each page view is what costs CPU time).
  let memoBoot = "";
  let view: Json = null;
  if (site?.data) {
    const key = site.savedAt + "|" + (locked ? 1 : 0);
    if (!bootMemo || bootMemo.key !== key) {
      const v: Json = locked ? publicView(site.data) : site.data;
      const boot = JSON.stringify({ data: v, savedAt: site.savedAt })
        .replace(/</g, "\\u003c")
        .replace(/\u2028/g, "\\u2028")
        .replace(/\u2029/g, "\\u2029");
      bootMemo = { key, view: v, boot };
    }
    view = bootMemo.view;
    memoBoot = bootMemo.boot;
  }
  // Unknown addresses get a real 404 status (only when the site data could be read, so a database hiccup never 404s real pages).
  const known = !view || isKnownPath(view, path);

  html = html.replace(
    "</title>",
    '</title>\n<link rel="icon" href="/favicon.ico?v=2" sizes="any">\n<link rel="icon" type="image/png" sizes="192x192" href="/favicon.png?v=2">\n<link rel="icon" type="image/png" sizes="512x512" href="/favicon-512.png?v=2">\n<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=2">',
  );
  if (view) {
    const m: Meta = known ? pageMeta(view, path, origin) : { title: "Page not found | " + String(view.title || "Maskan Estates"), desc: "", robots: "noindex,follow" };
    html = html
      .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(m.title)}</title>`)
      .replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${esc(m.desc)}">`)
      .replace("<!--SEO-HEAD-->", () => seoHead(view, path, origin, known))
      .replace(
        "<body>",
        () =>
          "<body>" +
          (known && !isAdmin
            ? crawlNav(view) + toolArticle(view, path)
            : !known
              ? `<noscript><h1>Page not found (404)</h1><p>This page does not exist or is no longer published.</p>${crawlNav(view)}</noscript>`
              : ""),
      );
    const boot = memoBoot;
    // The locked admin page gets no embedded copy at all: it fetches the full site with the key.
    html = html.replace("<!--SITE-DATA-->", () => (locked && isAdmin ? "" : `<script id="site-boot" type="application/json">${boot}</script>`));
  } else {
    html = html.replace("<!--SEO-HEAD-->", isAdmin ? '<meta name="robots" content="noindex,nofollow">' : DEFAULT_TAGS);
  }

  const headers: Record<string, string> = {
    "content-type": "text/html; charset=utf-8",
    // Public pages may be kept briefly by Cloudflare / browsers' shared caches (seconds set in Admin > Optimise & speed,
    // default 60); the admin panel and 404 pages are never cached. Visitors always revalidate (max-age=0).
    "cache-control": cacheControl(view, known && !isAdmin),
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
  const origin = new URL(request.url).origin;
  const site = await readSiteCached().catch(() => null);
  const d = (site?.data ? (adminKeyConfigured() ? publicView(site.data) : site.data) : {}) as Json;
  // path -> last-modified date (only where the site really records one)
  const paths = new Map<string, string | undefined>();
  const add = (p: string, lastmod?: string) => {
    if (!paths.has(p)) paths.set(p, lastmod);
  };
  for (const p of ["/", "/newsflash", "/doc"]) add(p);
  // Empty listing pages stay out of the sitemap (they would be thin pages).
  if ((d.vids || []).some(isPlainVid)) add("/videos");
  if ((d.vids || []).some(isGuideVid)) add("/guide");
  if ((d.gal || []).some((g: Json) => g && g.pub && g.img)) add("/gallery");
  for (const p of d.pages || []) if (p.pub && p.kind !== "link" && p.slug) add("/" + p.slug);
  for (const b of d.boxes || []) if (b.title && !(b.ext && b.extm !== "embed")) add("/tools/" + toolSlug(b));
  for (const a of d.arts || []) if (a.pub && a.slug) add("/newsflash/" + a.slug, isoDate(a.date));
  for (const v of d.vids || []) if (v.pub && v.slug) add((v.guide ? "/guide/" : "/videos/") + v.slug, isoDate(v.date));
  for (const p of projectSitemapPaths(d)) add(p);
  if ((d.faqs || []).some((f: Json) => f && f.pub !== false && f.hide !== true && String(f.q || "").trim() && faqText(f.a))) add("/faqs");
  for (const f of d.faqs || []) if (f && f.pub !== false && f.hide === true && f.slug && String(f.q || "").trim() && faqText(f.a)) add("/faqs/" + f.slug);
  for (const f of d.slides || []) if ((f.lk || "page") === "page" && f.slug) add("/featured/" + f.slug);
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    [...paths]
      .map(([p, lm]) => `  <url><loc>${esc(origin + encodeURI(p))}</loc>${lm ? `<lastmod>${lm}</lastmod>` : ""}</url>`)
      .join("\n") +
    "\n</urlset>\n";
  return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=600" } });
}

/** robots.txt is built per request so the Sitemap line always carries the live domain. */
export function renderRobots(request: Request): Response {
  const moved = hostRedirect(request);
  if (moved) return moved;
  const origin = new URL(request.url).origin;
  // Everything public stays open (pages, /media photos, /guide, /tools). Closed: the admin panel, each tool's private
  // admin tab and the data endpoints; the two endpoints that visitors' pages read stay open so Google can render them.
  const body = [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /tools/*/admin",
    "Disallow: /api/",
    "Allow: /api/reviews",
    "Allow: /api/tool-data",
    "",
    `Sitemap: ${origin}/sitemap.xml`,
    "",
  ].join("\n");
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
  const name = String(d.title || "Dhamultan");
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
  if ((d.vids || []).some(isPlainVid)) out.push(line("Videos", "/videos"));
  if ((d.vids || []).some(isGuideVid)) out.push(line("Guide", "/guide", "Video guides with step-by-step explanations"));
  if ((d.gal || []).some((g: Json) => g && g.pub && g.img)) out.push(line("Gallery", "/gallery"));
  const tools = (d.boxes || []).filter((b: Json) => b && b.title && !(b.ext && b.extm !== "embed"));
  if (tools.length) {
    out.push("", "## Calculators and tools", "");
    for (const b of tools.slice(0, 30)) out.push(line(toolSeo(b).name, "/tools/" + toolSlug(b), toolSeo(b).desc));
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
