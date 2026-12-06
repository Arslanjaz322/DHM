import { afterEach, describe, expect, it } from "vitest";

import { publicView, sameSeoOwnerFields } from "@/lib/backend/site-data.server";

describe("open admin", () => {
  it("treats every request as the owner without any sign-in", async () => {
    const { getSession } = await import("@/lib/backend/auth.server");
    const s = await getSession(new Request("https://example.test/api/site-data", { method: "POST" }));
    expect(s?.role).toBe("owner");
  });
});

describe("owner-only SEO fields", () => {
  it("treats a changed AdSense ID or custom head code as an owner-only change", () => {
    const cur = { seo: { ads: "ca-pub-1234567890", head: "<meta x>", desc: "a" } };
    expect(sameSeoOwnerFields(cur, { seo: { ads: "ca-pub-1234567890", head: "<meta x>", desc: "b" } })).toBe(true);
    expect(sameSeoOwnerFields(cur, { seo: { ads: "ca-pub-9999999999", head: "<meta x>" } })).toBe(false);
    expect(sameSeoOwnerFields(cur, { seo: { ads: "ca-pub-1234567890", head: "<script>" } })).toBe(false);
  });
});

import { looksLikeImage, readBufferLimited, readTextLimited } from "@/lib/backend/util.server";
import { withSecurityHeaders } from "@/lib/security-headers";

const bytes = (...n: number[]) => new Uint8Array(n).buffer;
const ascii = (s: string) => new TextEncoder().encode(s).buffer as ArrayBuffer;

describe("upload content checks", () => {
  it("accepts real picture headers and rejects mismatches", () => {
    expect(looksLikeImage("image/png", bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a))).toBe(true);
    expect(looksLikeImage("image/jpeg", bytes(0xff, 0xd8, 0xff, 0xe0))).toBe(true);
    expect(looksLikeImage("image/gif", ascii("GIF89a"))).toBe(true);
    expect(looksLikeImage("image/webp", ascii("RIFF\0\0\0\0WEBP"))).toBe(true);
    expect(looksLikeImage("image/svg+xml", ascii("  <svg xmlns='http://www.w3.org/2000/svg'/>"))).toBe(true);
    expect(looksLikeImage("image/png", ascii("<html><script>alert(1)</script>"))).toBe(false);
    expect(looksLikeImage("image/jpeg", bytes(0x89, 0x50, 0x4e, 0x47))).toBe(false);
    expect(looksLikeImage("application/pdf", ascii("%PDF"))).toBe(false);
  });
});

describe("request body limits", () => {
  const req = (body: string, headers: Record<string, string> = {}) =>
    new Request("https://example.test/x", { method: "POST", body, headers });
  it("reads bodies that fit", async () => {
    expect(await readTextLimited(req("hello"), 10)).toBe("hello");
  });
  it("refuses bodies over the limit", async () => {
    expect(await readTextLimited(req("x".repeat(50)), 10)).toBeNull();
    expect((await readBufferLimited(req("x".repeat(50)), 10)) === null).toBe(true);
  });
  it("refuses early when Content-Length already exceeds the limit", async () => {
    expect(await readTextLimited(req("hi", { "content-length": "999999" }), 10)).toBeNull();
  });
});

describe("security headers", () => {
  it("adds missing headers and keeps existing ones", () => {
    const r = withSecurityHeaders(new Response("ok", { headers: { "referrer-policy": "no-referrer" } }));
    expect(r.headers.get("strict-transport-security")).toContain("max-age=");
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
    expect(r.headers.get("referrer-policy")).toBe("no-referrer");
  });
});

describe("admin key lock (ADMIN_KEY)", () => {
  const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;
  const post = (token?: string) =>
    new Request("https://example.test/api/site-data", { method: "POST", headers: token ? { "x-admin-token": token } : {} });
  afterEach(() => {
    delete env["ADMIN_KEY"];
  });

  it("rejects requests without the right key once ADMIN_KEY is set", async () => {
    const { getSession, hasAdminKey } = await import("@/lib/backend/auth.server");
    env["ADMIN_KEY"] = "correct-horse-battery-staple";
    expect(await getSession(post())).toBeNull();
    expect(await getSession(post("wrong"))).toBeNull();
    expect(hasAdminKey(post("correct-horse-battery-staple"))).toBe(true);
    expect((await getSession(post("correct-horse-battery-staple")))?.role).toBe("owner");
  });

  it("stays open when ADMIN_KEY is not set", async () => {
    const { getSession, hasAdminKey } = await import("@/lib/backend/auth.server");
    expect((await getSession(post()))?.role).toBe("owner");
    expect(hasAdminKey(post("anything"))).toBe(false);
  });
});

describe("public view of the site", () => {
  it("drops unpublished items but keeps everything else", () => {
    const site = {
      title: "T",
      arts: [{ slug: "a", pub: true }, { slug: "b", pub: false }, { slug: "c" }],
      pages: [{ slug: "p1", pub: true }, { slug: "p2" }],
      projs: [{ slug: "x", pub: true }, { slug: "y", pub: false }],
      vids: [{ slug: "v1", pub: true }, { slug: "v2", pub: false }],
      gal: [{ img: "1", pub: true }, { img: "2", pub: false }],
      faqs: [{ q: "a", pub: true }, { q: "b", pub: false }, { q: "c" }],
      boxes: [{ title: "kept" }],
    };
    const v = publicView(site);
    expect(v.arts.map((x: { slug: string }) => x.slug)).toEqual(["a"]);
    expect(v.pages).toHaveLength(1);
    expect(v.projs).toHaveLength(1);
    expect(v.vids).toHaveLength(1);
    expect(v.gal).toHaveLength(1);
    expect(v.faqs.map((x: { q: string }) => x.q)).toEqual(["a", "c"]);
    expect(v.boxes).toEqual(site.boxes);
    expect(site.arts).toHaveLength(3); // the original is not modified
  });
});

import { stripAppSchema } from "@/lib/backend/pages.server";

describe("tool page structured data", () => {
  it("removes application schema but keeps other structured data", () => {
    const app = '<script type="application/ld+json">{"@context":"https://schema.org","@type":"SoftwareApplication","name":"Doc Print"}</script>';
    const crumb = '<script type="application/ld+json">{"@type":"BreadcrumbList","itemListElement":[]}</script>';
    const out = stripAppSchema("<head>" + app + "\n" + crumb + "</head>");
    expect(out).not.toContain("SoftwareApplication");
    expect(out).toContain("BreadcrumbList");
  });
});
