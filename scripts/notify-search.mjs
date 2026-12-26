import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const origin = "https://alania.fun";
// Public proof of control as defined by IndexNow, not an account credential.
const key = "c860b1094058409c843a6456b77bdb37";
const proofPath = "/" + key + ".txt";
const endpoint = "https://api.indexnow.org/indexnow";
// Windows prerender can emit CRCRLF before </body>. Pages builds use LF.
const lf = text => text.replace(/\r+\n/g, "\n");

export async function notification(paths, send = false, request = fetch) {
  const local = path => readFile("dist" + path, "utf8");
  const live = async path => {
    const response = await request(origin + path, {
      signal: AbortSignal.timeout(20000), redirect: "error",
    });
    if (response.status !== 200) throw Error(path + " HTTP " + response.status);
    return response.text();
  };
  if (!paths.length || paths.length > 10000) throw Error("Specify changed page paths");
  const sitemap = await local("/sitemap.xml");
  const known = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]));
  const list = [...new Set(paths)];
  for (const path of list) {
    if (!/^\/(?:guide\/(?:[a-z0-9-]+\/)?)?$/.test(path) || !known.has(origin + path)) {
      throw Error("Only canonical site paths from the current sitemap are allowed");
    }
  }
  if ((await local(proofPath)).trim() !== key) throw Error("Incorrect local proof");
  if (send && (await live(proofPath)).trim() !== key) throw Error("Incorrect public proof");
  for (const path of list) {
    const html = await local(path + "index.html");
    if (!html.includes('rel="canonical" href="' + origin + path + '"')) throw Error("Missing canonical " + path);
    if (send && lf(await live(path)) !== lf(html)) throw Error("Published version differs " + path);
  }
  const urlList = list.map(path => origin + path);
  if (!send) return { status: "preview", urlList };
  const response = await request(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: "alania.fun", key, urlList }),
    signal: AbortSignal.timeout(20000), redirect: "error",
  });
  if (![200, 202].includes(response.status)) throw Error("IndexNow HTTP " + response.status);
  return { status: response.status, urlList };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values, positionals } = parseArgs({
    options: { send: { type: "boolean", default: false } }, allowPositionals: true,
  });
  console.log(JSON.stringify(await notification(positionals, values.send)));
}
