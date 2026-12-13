import { describe, expect, it } from "vitest";

import { buildSitemap } from "@/lib/backend/sitemap.server";

const origin = "https://example.test";
const site = {
  arts: [
    { title: "A", slug: "live", pub: true, date: "2026-11-14", img: "/media/a.jpg" },
    { title: "B", slug: "draft", pub: false },
  ],
  vids: [{ slug: "v1", pub: true, url: "https://youtu.be/x", date: "2026-10-01" }],
  boxes: [{ title: "Fee Calculator" }],
  pages: [{ slug: "about", pub: true }, { slug: "ext", pub: true, kind: "link" }],
  projCats: [{ id: "c", name: "C", slug: "c" }],
  projs: [{ title: "P", slug: "p", cat: "c", pub: true }],
  faqs: [{ q: "Q?", a: "Answer", pub: true, hide: true, slug: "q" }],
};

describe("sitemap (built from site data, separate file)", () => {
  it("index lists only the sitemaps that have pages", () => {
    const xml = buildSitemap({}, origin, "index")!;
    expect(xml).toContain("<sitemapindex");
    expect(xml).toContain("/sitemap-pages.xml");
    expect(xml).not.toContain("/sitemap-news.xml");
  });

  it("a new published article appears and a draft does not, with lastmod and picture", () => {
    const xml = buildSitemap(site, origin, "news")!;
    expect(xml).toContain("<loc>https://example.test/newsflash/live</loc><lastmod>2026-11-14</lastmod>");
    expect(xml).toContain("https://example.test/media/a.jpg");
    expect(xml).not.toContain("draft");
  });

  it("covers tools, projects, faqs, videos and custom pages; link-only pages stay out", () => {
    expect(buildSitemap(site, origin, "tools")).toContain("/tools/fee-calculator");
    expect(buildSitemap(site, origin, "projects")).toContain("/projects/c/p");
    expect(buildSitemap(site, origin, "faqs")).toContain("/faqs/q");
    expect(buildSitemap(site, origin, "videos")).toContain("/videos/v1");
    const pages = buildSitemap(site, origin, "pages")!;
    expect(pages).toContain("/about");
    expect(pages).not.toContain("/ext");
  });

  it("unknown or empty sitemap names return null (404)", () => {
    expect(buildSitemap({}, origin, "news")).toBeNull();
    expect(buildSitemap(site, origin, "nope")).toBeNull();
  });
});
