import { describe, expect, it } from "vitest";

import { seoHead } from "@/lib/backend/pages.server";
import { sameSeoOwnerFields } from "@/lib/backend/site-data.server";

const origin = "https://example.test";
const base = { title: "Dhamultan", seo: {}, arts: [], vids: [], pages: [], boxes: [] };

describe("Page SEO (per page meta description, keywords, schema)", () => {
  it("writes the custom description, keywords and schema type into the head", () => {
    const d = {
      ...base,
      pageSeo: {
        "/newsflash": {
          desc: "Custom newsflash description",
          kw: "DHA Multan news, plot updates, DHA Multan news",
          type: "CollectionPage",
          ld: "",
        },
      },
    };
    const h = seoHead(d, "/newsflash", origin);
    expect(h).toContain('<meta property="og:description" content="Custom newsflash description">');
    expect(h).toContain('<meta name="keywords" content="DHA Multan news, plot updates">');
    expect(h).toContain('"@type":"CollectionPage"');
  });

  it("replaces the automatic WebPage block with valid custom JSON-LD (script tags allowed) and ignores invalid JSON", () => {
    const good = seoHead(
      {
        ...base,
        pageSeo: {
          "/doc": {
            ld: '<script type="application/ld+json">{"@type":"Service","name":"Doc service"}</script>',
          },
        },
      },
      "/doc",
      origin,
    );
    expect(good).toContain('"@type":"Service"');
    expect(good).toContain('"@context":"https://schema.org"');
    expect(good).not.toContain('"@type":"WebPage"');
    const bad = seoHead({ ...base, pageSeo: { "/doc": { ld: "{not json" } } }, "/doc", origin);
    expect(bad).toContain('"@type":"WebPage"');
  });

  it("never lets custom JSON-LD close the script tag", () => {
    const h = seoHead(
      { ...base, pageSeo: { "/doc": { ld: '{"@type":"Service","name":"a</script><b>"}' } } },
      "/doc",
      origin,
    );
    expect(h).not.toContain("<b>");
    expect(h).toContain("\\u003c");
  });

  it("treats a changed page SEO block as an owner-only change", () => {
    const cur = { pageSeo: { "/": { desc: "a" } } };
    expect(sameSeoOwnerFields(cur, { pageSeo: { "/": { desc: "a" } } })).toBe(true);
    expect(sameSeoOwnerFields(cur, { pageSeo: { "/": { desc: "b" } } })).toBe(false);
  });
});
