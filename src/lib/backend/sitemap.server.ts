// SITEMAP — one separate file for everything Google is told about.
//
// How it stays up to date: nothing here is stored. Every request builds the sitemap from the published
// site data (the same data the admin panel saves), so a new article, video, project, FAQ, tool box or page
// appears automatically a moment after you save it, and an unpublished or deleted one disappears.
//
// Addresses:
//   /sitemap.xml            index that lists the sitemaps below (submit ONLY this one in Google Search Console)
//   /sitemap-pages.xml      home + main pages + your custom pages
//   /sitemap-news.xml       Newsflash articles (with last-modified dates and pictures)
//   /sitemap-videos.xml     video pages
//   /sitemap-tools.xml      tool boxes / calculators
//   /sitemap-projects.xml   project categories and projects (with cover pictures)
//   /sitemap-faqs.xml       FAQ page and its own question pages
//
// To add a NEW kind of page later: add one entry to GROUPS below (name + a function that returns its pages).
// To change a setting (cache time, turn splitting off, hide a page): edit SETTINGS right below.
// If you add a page address to the website, also keep isKnownPath() in pages.server.ts in step (see README).

import { adminKeyConfigured } from "./auth.server";
import { esc, faqText, hostRedirect, isoDate, slugify } from "./pages.server";
import { projectCategories, projectCover, projectPath, publishedProjects } from "./projects.server";
import { publicView, readSiteCached } from "./site-data.server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- free-form site JSON
type Json = any;

/* ------------------------------------------------------------------ SETTINGS (easy to change) */
export const SETTINGS = {
  /** true: /sitemap.xml is an index of the sitemaps above. false: one single sitemap with every address. */
  split: true,
  /** How long Cloudflare/browsers may keep a copy, in seconds. Lower = changes show faster. */
  cacheSeconds: 60,
  /** Add <image:image> pictures for articles and projects (helps Google Images). */
  images: true,
  /** Addresses that must never be listed (exact match, e.g. "/doc"). */
  exclude: [] as string[],
  /** Google allows at most 50,000 addresses per sitemap file. */
  maxUrls: 50000,
};

/* ------------------------------------------------------------------ TYPES */
type Entry = { path: string; lastmod?: string | undefined; images?: string[] };
type Group = { name: string; build: (d: Json) => Entry[] };

/* ------------------------------------------------------------------ WHAT EACH SITEMAP CONTAINS */
const GROUPS: Group[] = [
  {
    name: "pages",
    build: (d) => {
      const out: Entry[] = [{ path: "/" }, { path: "/newsflash" }, { path: "/doc" }];
      // Empty listing pages stay out (they would be thin pages).
      if ((d.vids || []).some((v: Json) => v && v.pub && v.url)) out.push({ path: "/videos" });
      if ((d.gal || []).some((g: Json) => g && g.pub && g.img)) out.push({ path: "/gallery" });
      for (const p of d.pages || []) if (p && p.pub && p.kind !== "link" && p.slug) out.push({ path: "/" + p.slug });
      for (const f of d.slides || []) if (f && (f.lk || "page") === "page" && f.slug) out.push({ path: "/featured/" + f.slug });
      return out;
    },
  },
  {
    name: "news",
    build: (d) =>
      (d.arts || [])
        .filter((a: Json) => a && a.pub && a.slug)
        .map((a: Json) => ({ path: "/newsflash/" + a.slug, lastmod: isoDate(a.upd || a.mod || a.date), images: [a.img] })),
  },
  {
    name: "videos",
    build: (d) =>
      (d.vids || [])
        .filter((v: Json) => v && v.pub && v.slug)
        .map((v: Json) => ({ path: "/videos/" + v.slug, lastmod: isoDate(v.upd || v.mod || v.date) })),
  },
  {
    name: "tools",
    build: (d) =>
      (d.boxes || [])
        .filter((b: Json) => b && b.title && !(b.ext && b.extm !== "embed"))
        .map((b: Json) => ({ path: "/tools/" + slugify(String(b.title)) })),
  },
  {
    name: "projects",
    build: (d) => {
      const pubs = publishedProjects(d);
      const out: Entry[] = [];
      if (pubs.length) out.push({ path: "/projects" });
      for (const c of projectCategories(d)) out.push({ path: "/projects/" + c.slug, images: [c.img] });
      for (const p of pubs) out.push({ path: projectPath(d, p), lastmod: isoDate(p.upd || p.mod), images: [projectCover(p)] });
      return out;
    },
  },
  {
    name: "faqs",
    build: (d) => {
      const ok = (f: Json) => f && f.pub !== false && String(f.q || "").trim() && faqText(f.a);
      const out: Entry[] = [];
      if ((d.faqs || []).some((f: Json) => ok(f) && f.hide !== true)) out.push({ path: "/faqs" });
      for (const f of d.faqs || []) if (ok(f) && f.hide === true && f.slug) out.push({ path: "/faqs/" + f.slug });
      return out;
    },
  },
];

/* ------------------------------------------------------------------ BUILDING THE XML */
const XML = '<?xml version="1.0" encoding="UTF-8"?>\n';
const NS = "http://www.sitemaps.org/schemas/sitemap/0.9";
const NS_IMG = "http://www.google.com/schemas/sitemap-image/1.1";

function absUrl(u: unknown, origin: string): string {
  const s = String(u || "");
  if (/your-image-path|yourdomain|example\.(com|org)\b|%[a-z_]+%/i.test(s)) return "";
  if (/^https?:\/\//.test(s)) return s;
  if (s.startsWith("/")) return origin + encodeURI(s);
  return "";
}

/** Entries of one group, cleaned: no duplicates, no excluded addresses, capped at the Google limit. */
function entriesOf(group: Group, d: Json): Entry[] {
  const seen = new Set<string>();
  const out: Entry[] = [];
  for (const e of group.build(d)) {
    if (!e.path || seen.has(e.path) || SETTINGS.exclude.includes(e.path)) continue;
    seen.add(e.path);
    out.push(e);
  }
  return out.slice(0, SETTINGS.maxUrls);
}

const newest = (list: Entry[]) => list.map((e) => e.lastmod).filter(Boolean).sort().pop();

function urlset(list: Entry[], origin: string): string {
  const withImages = SETTINGS.images && list.some((e) => e.images?.length);
  const body = list
    .map((e) => {
      const imgs = SETTINGS.images
        ? [...new Set((e.images || []).map((u) => absUrl(u, origin)).filter(Boolean))]
            .slice(0, 10)
            .map((u) => `<image:image><image:loc>${esc(u)}</image:loc></image:image>`)
            .join("")
        : "";
      return `  <url><loc>${esc(origin + encodeURI(e.path))}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ""}${imgs}</url>`;
    })
    .join("\n");
  return `${XML}<urlset xmlns="${NS}"${withImages ? ` xmlns:image="${NS_IMG}"` : ""}>\n${body}\n</urlset>\n`;
}

/** Pure function (also used by the tests): site data + origin + requested file name -> XML, or null if there is no such sitemap. */
export function buildSitemap(d: Json, origin: string, name: string): string | null {
  const groups = GROUPS.map((g) => ({ g, list: entriesOf(g, d) }));
  const all = (): Entry[] => {
    const seen = new Set<string>();
    return groups.flatMap((x) => x.list).filter((e) => !seen.has(e.path) && seen.add(e.path));
  };
  if (name === "index") {
    if (!SETTINGS.split) return urlset(all(), origin);
    const items = groups
      .filter((x) => x.list.length)
      .map((x) => `  <sitemap><loc>${esc(origin)}/sitemap-${x.g.name}.xml</loc>${newest(x.list) ? `<lastmod>${newest(x.list)}</lastmod>` : ""}</sitemap>`)
      .join("\n");
    return `${XML}<sitemapindex xmlns="${NS}">\n${items}\n</sitemapindex>\n`;
  }
  const hit = SETTINGS.split ? groups.find((x) => x.g.name === name) : undefined;
  return hit && hit.list.length ? urlset(hit.list, origin) : null;
}

/* ------------------------------------------------------------------ REQUEST HANDLER */
export async function renderSitemap(request: Request): Promise<Response> {
  const moved = hostRedirect(request);
  if (moved) return moved;
  const url = new URL(request.url);
  const m = /^\/sitemap(?:-([a-z]+))?\.xml$/.exec(url.pathname);
  const site = await readSiteCached().catch(() => null);
  const d = (site?.data ? (adminKeyConfigured() ? publicView(site.data) : site.data) : {}) as Json;
  const xml = m ? buildSitemap(d, url.origin, m[1] || "index") : null;
  if (xml === null) return new Response("Not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  const s = SETTINGS.cacheSeconds;
  return new Response(request.method === "HEAD" ? null : xml, {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": `public, max-age=${Math.min(s, 60)}, s-maxage=${s}, stale-while-revalidate=300`,
      "x-robots-tag": "noindex",
    },
  });
}
