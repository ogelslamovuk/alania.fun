import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { notification } from "./notify-search.mjs";

const paths = ["/", "/guide/osetiya-na-vyhodnye/"];
const local = async url => {
  assert.equal(new URL(url).origin, "https://alania.fun");
  const content = await readFile("dist" + new URL(url).pathname + (url.endsWith("/") ? "index.html" : ""), "utf8");
  // Exercise both doubled CR on a Windows machine and plain LF on Linux CI.
  return new Response(content.includes("\r\n") ? content.replace(/\r+\n/g, "\n") : content.replaceAll("\n", "\r\r\n"));
};

test("preview is offline, removes duplicates and refuses unlisted URLs", async () => {
  const refuse = () => assert.fail("unexpected request");
  const r = await notification([...paths, "/"], false, refuse);
  assert.equal(r.status, "preview");
  assert.equal(r.urlList.length, 2);
  for (const p of ["", "/guide/unknown/", "//bad/", "/?utm_source=x", "/#trips", "/guide/../", "https://alania.fun/"]) {
    await assert.rejects(notification([p], true, refuse), /canonical/);
  }
  await assert.rejects(notification([], true, refuse), /Specify/);
});

test("missing proof or stale HTML prevents notification", async () => {
  await assert.rejects(notification(paths, true, async () => new Response("wrong")), /proof/);
  await assert.rejects(notification(paths, true, url => url.endsWith(".txt") ? local(url) : new Response("old")), /differs/);
});

test("one POST per release, verification pending is distinct from success and rejection", async () => {
  for (const status of [200, 202, 403, 429]) {
    let count = 0;
    const run = notification(paths, true, (url, opts) => {
      if (opts.method !== "POST") return local(url);
      count++;
      assert.equal(url, "https://api.indexnow.org/indexnow");
      const data = JSON.parse(opts.body);
      assert.equal(data.host, "alania.fun");
      assert.match(data.key, /^[a-z0-9]{32}$/);
      assert.deepEqual(data.urlList, paths.map(p => "https://alania.fun" + p));
      return new Response("", { status });
    });
    if (status < 300) assert.equal((await run).status, status);
    else await assert.rejects(run, new RegExp("HTTP " + status));
    assert.equal(count, 1);
  }
});
