import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { inspect } from "./monitor.mjs";

async function local(url) {
  const { pathname, host } = new URL(url);
  if (host !== "alania.fun") throw Error("offline");
  return { text: await readFile("dist" + pathname + (pathname.endsWith("/") ? "index.html" : ""), "utf8") };
}

test("all built pages pass even if external sources fail", async () => {
  const report = await inspect(local, true, 0);
  assert.deepEqual(report.failures, []);
  assert.equal(report.summary.match(/нет данных/g).length, 3);
});

test("retries transport failures, rejects missing pages, blocked indexing and incorrect sitemap", async () => {
  let tries = 0;
  const report = await inspect(async url => {
    if (url.endsWith("/guide/") && !tries++) throw Error("transient");
    if (url.endsWith("/fiagdon/")) throw Error("404");
    if (url.endsWith("/sitemap.xml")) return { text: "<empty/>" };
    const result = await local(url);
    if (url.endsWith("/tsey/")) result.robots = "noindex";
    return result;
  }, false, 0);
  assert.equal(tries, 2);
  assert.deepEqual(report.failures.sort(), ["/guide/fiagdon/", "/guide/tsey/", "/sitemap.xml"]);
});

test("distinguishes baseline observations from differences without emitting third-party content", async () => {
  const report = await inspect(async url => {
    if (url.startsWith("https://alania.fun/")) return local(url);
    return { text: "<p>4-х местное авто — 12 000 ₽</p>" + "untrusted ".repeat(50) };
  }, true, 0);
  assert.equal(report.summary.match(/ориентир найден/g).length, 1);
  assert.equal(report.summary.match(/требуется сверка/g).length, 2);
  assert.doesNotMatch(report.summary, /untrusted/);
});
