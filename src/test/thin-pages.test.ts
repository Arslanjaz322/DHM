import { describe, expect, it } from "vitest";

import { PAGE_COPY_DEFAULT, cleanRich, pageCopyFor } from "@/lib/backend/page-copy";
import { hostRedirect, seoHead } from "@/lib/backend/pages.server";

const words = (html: string) => html.replace(/<[^>]*>/g, " ").split(/\s+/).filter(Boolean).length;

describe("Thin pages have real text (Semrush: low word count / low text-HTML ratio)", () => {
  it("every flagged page has at least 250 words of built-in copy", () => {
    for (const path of ["/", "/newsflash", "/doc", "/contact", "/projects", "/projects/developed-projects", "/projects/under-development-projects", "/projects/upcoming-projects"]) {
      expect(words(PAGE_COPY_DEFAULT[path] || ""), path).toBeGreaterThanOrEqual(250);
    }
  });

  it("an owner's pageCopy entry overrides the built-in text", () => {
    expect(pageCopyFor({ pageCopy: { "/doc": "<p>Mine</p>" } }, "/doc")).toBe("<p>Mine</p>");
    expect(pageCopyFor({}, "/doc/")).toBe(PAGE_COPY_DEFAULT["/doc"]);
  });

  it("cleanRich drops scripts, event attributes and unsafe links", () => {
    const out = cleanRich('<p onclick="x()">Hi</p><script>alert(1)</script><a href="javascript:alert(1)">bad</a><a href="/doc">ok</a>');
    expect(out).toBe('<p>Hi</p><a>bad</a><a href="/doc">ok</a>');
  });

  it("no built-in text keeps the old brand or the removed home title", () => {
    const all = Object.values(PAGE_COPY_DEFAULT).join(" ");
    expect(all).not.toMatch(/maskan/i);
    expect(all).not.toMatch(/Unofficial DHA Multan Transfer Fee Calculator/i);
  });
});

describe("Home title and host", () => {
  it("the home page no longer uses the 'Unofficial ... Transfer Fee Calculator & Tools' title", () => {
    const h = seoHead({ title: "DHAMULTAN", seo: {}, arts: [], vids: [], pages: [], boxes: [] }, "/", "https://dhamultan.online");
    expect(h).toContain("DHA Multan Plot Updates, Charges &amp; Free Tools | DHAMULTAN");
    expect(h).not.toContain("Unofficial DHA Multan Transfer Fee Calculator");
    expect(h).toContain('<link rel="sitemap"');
  });

  it("www is redirected to the bare domain with a 301", () => {
    const r = hostRedirect(new Request("https://www.dhamultan.online/contact?a=1"));
    expect(r?.status).toBe(301);
    expect(r?.headers.get("location")).toBe("https://dhamultan.online/contact?a=1");
    expect(hostRedirect(new Request("https://dhamultan.online/"))).toBeNull();
  });
});
