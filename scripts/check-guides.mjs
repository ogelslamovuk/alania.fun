import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { guides } from "../src/data/guides.ts";

const domain = "https://alania.fun";
const path = slug => "/guide/" + slug + "/";
const expected = ["/", "/guide/", ...guides.map(g => path(g.slug))];
const file = name => readFile("dist" + name, "utf8");
const urls = [...(await file("/sitemap.xml")).matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
assert.ok(guides.length >= 20);
assert.deepEqual(urls.sort(), expected.map(p => domain + p).sort());
const pages = new Map(await Promise.all(expected.map(async p => [p, await file(p + "index.html")])));
const titles = new Set(), descriptions = new Set(), headings = new Set();
const images = new Set();
assert.ok(pages.get("/").includes('href="/guide/"'));
for (const slug of ["osetiya-na-vyhodnye", "skolko-stoit-poezdka", "rekom", "po-puti-v-tbilisi"]) {
  assert.ok(pages.get("/").includes('href="' + path(slug) + '"'), slug);
  assert.ok(pages.has(path(slug)), slug);
}
for (const [pathname, html] of pages) {
  assert.doesNotMatch(html, /\uFFFD|\?\?\?|РџР|СЃР/);
  const url = domain + pathname;
  assert.ok(html.includes('rel="canonical" href="' + url + '"'), url);
  assert.ok(html.includes('property="og:url" content="' + url + '"'), url);
  assert.ok(html.includes('name="twitter:image"'), url);
  assert.equal((html.match(/<h1[ >]/g) || []).length, 1, url);
  for (const [values, pattern] of [
    [titles, /<title>(.+?)<\/title>/], [headings, /<h1[^>]*>(.+?)<\/h1>/],
    [descriptions, /name="description"\s+content="([^"]+)"/],
  ]) {
    const value = html.match(pattern)?.[1];
    assert.ok(value && !values.has(value), "Empty or duplicate metadata: " + url);
    values.add(value);
  }
  for (const [, ref] of html.matchAll(/(?:href|src|srcSet|srcset)="([^"]+)"/g)) {
    const target = new URL(ref, url);
    if (target.origin !== domain) continue;
    if (pages.has(target.pathname)) {
      if (target.hash) assert.ok(pages.get(target.pathname).includes('id="' + target.hash.slice(1) + '"'), ref);
    } else {
      assert.match(target.pathname, /^\/(?:assets|videos|images|fonts)\/|^\/(?:guide-clicks\.js|favicon\.svg)$/, ref);
      images.add(target.pathname);
    }
  }
  const graph = JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1])["@graph"];
  assert.ok(graph.some(g => g["@id"] === url));
  assert.ok(graph.some(g => g["@type"] === "Service"));
  const guide = guides.find(g => path(g.slug) === pathname);
  if (!guide) continue;
  assert.ok(pages.get("/guide/").includes('href="' + pathname + '"'), pathname);
  assert.ok(html.includes(encodeURIComponent(guide.message)));
  assert.equal(graph.find(g => g["@type"] === "Article").headline, guide.title);
  assert.equal(graph.find(g => g["@type"] === "BreadcrumbList").itemListElement.at(-1).item, url);
  assert.deepEqual(graph.find(g => g["@type"] === "FAQPage").mainEntity.map(q => [q.name, q.acceptedAnswer.text]), guide.faq);
  for (const text of guide.faq.flat()) assert.ok(html.includes(text), text);
  for (const slug of guide.related) {
    assert.ok(slug !== guide.slug && pages.has(path(slug)) && html.includes('href="' + path(slug) + '"'), slug);
  }
  assert.ok(html.includes("/images/" + guide.photo + ".webp"));
}
for (const asset of images) assert.ok((await readFile("dist" + asset)).length > 0, asset);
console.log("Verified", pages.size, "pages,", images.size, "local assets, metadata, FAQ, navigation and contact drafts.");
