import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";

const { values } = parseArgs({ options: { outDir: { type: "string", default: "dist" } } });
const outDir = resolve(values.outDir);
const tempDir = resolve("node_modules/.tmp");

await build({ build: { outDir } });
await mkdir(tempDir, { recursive: true });
const serverDir = await mkdtemp(resolve(tempDir, "prerender-"));
try {
  await build({
    build: {
      ssr: "src/prerender.tsx",
      outDir: serverDir,
      copyPublicDir: false,
    },
  });

  const { prerender, guidePages } = await import(pathToFileURL(resolve(serverDir, "prerender.js")));
  const index = resolve(outDir, "index.html");
  const template = await readFile(index, "utf8");
  await writeFile(index, prerender(template), "utf8");
  const urls = ["https://alania.fun/"];
  for (const { url, html } of guidePages(template)) {
    if (!/^https:\/\/alania\.fun\/guide\/([a-z0-9-]+\/)?$/.test(url) || urls.includes(url)) {
      throw Error("Invalid or duplicate guide URL: " + url);
    }
    const folder = resolve(outDir, new URL(url).pathname.slice(1));
    await mkdir(folder, { recursive: true });
    await writeFile(resolve(folder, "index.html"), html);
    urls.push(url);
  }
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(url => "  <url><loc>" + url + "</loc></url>").join("\n")}
</urlset>\n`;
  await writeFile(resolve(outDir, "sitemap.xml"), sitemap);
} finally {
  await rm(serverDir, { recursive: true, force: true });
}
