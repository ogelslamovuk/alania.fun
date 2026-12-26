import { appendFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { guides } from "../src/data/guides.ts";

const site = "https://alania.fun";
const paths = ["/", "/guide/", ...guides.map(g => "/guide/" + g.slug + "/")];

// Only public, fixed pages. Never send fetched text to job commands, markup or logs.
const references = [
  ["Шанти Тур · три ущелья", "https://shantitour.ru/3-ushhelya-za-odin-den/", /4-х местное авто.{0,18}?12\s*000\s*₽/i, "12 000 ₽ за машину"],
  ["Discovery Ossetia · Цей", "https://discoveryossetia.ru/tours/tseyskaya-skazka", /14\s*000\s*₽.{0,15}до 4 человек/i, "14 000 ₽ за авто"],
  ["Alania Drive · Мамисон", "https://alania-drive.ru/ru/transfers", /Горнолыжный курорт Мамисон.{0,100}?8\s*400\s*₽/i, "от 8 400 ₽"],
];

async function get(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15000), redirect: "error" });
  if (response.status !== 200) throw Error(String(response.status));
  return { text: await response.text(), robots: response.headers.get("x-robots-tag") ?? "" };
}

export async function inspect(read = get, weekly = false, retryDelay = 2000) {
  const lines = ["## alania.fun · " + new Date().toISOString().slice(0, 10), ""];
  const failures = [];
  async function check(path, valid) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const { text, robots } = await read(site + path);
        if (!/noindex|\bnone\b/i.test(robots ?? "") && valid(text)) return true;
      } catch {
        // A transient network failure should not page the owner immediately.
      }
      if (!attempt) await sleep(retryDelay);
    }
    failures.push(path);
    return false;
  }
  await check("/robots.txt", text => text.includes("Sitemap: " + site + "/sitemap.xml") &&
    /^User-agent:\s*\*\s*$/im.test(text) && !/^Disallow:\s*\//im.test(text));
  await check("/sitemap.xml", text => {
    const urls = [...text.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
    return paths.length === urls.length && paths.every(path => urls.includes(site + path));
  });
  let count = 0;
  for (let i = 0; i < paths.length; i += 3) {
    const results = await Promise.all(paths.slice(i, i + 3).map(path => check(path, text =>
      text.includes('rel="canonical" href="' + site + path + '"') &&
      /<title>[^<]+<\/title>/.test(text) && /<h1[ >]/.test(text) &&
      !/<meta[^>]+(?:noindex|content="none")/i.test(text) &&
      text.includes("application/ld+json") && text.includes('href="https://wa.me/') &&
      text.includes('href="tel:+') && text.includes('href="/guide/'))));
    count += results.filter(Boolean).length;
  }
  lines.push("Страницы, доступные по HTTPS с заголовком, canonical, разметкой и контактами — " + count + " из " + paths.length + ".",
    "Также проверены robots.txt и состав sitemap.xml.",
    failures.length ? "Не прошли повторную проверку — " + failures.join(", ") : "Все проверки сайта прошли.",
    "", "Это проверка доступности для роботов. Позиции, показы, переходы и заявки здесь не измеряются.");
  if (weekly) {
    lines.push("", "### Предложения других организаторов", "",
      "Проверяем, встречается ли на публичной странице ориентир от 26.12.2026. Смена формулировки тоже может дать расхождение.", "");
    for (const [label, url, pattern, baseline] of references) {
      let result = "нет данных";
      try {
        const { text } = await read(url);
        const plain = text.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
          .replace(/<[^>]*>|&nbsp;|&#160;/g, " ").replace(/\s+/g, " ");
        if (plain.length > 300) result = pattern.test(plain) ? "ориентир найден" : "требуется сверка";
      } catch { /* An external source is not an availability dependency. */ }
      lines.push("- [" + label + "](" + url + ") · " + baseline + " — " + result);
    }
  }
  return { failures, summary: lines.join("\n") + "\n" };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { failures, summary } = await inspect(get, process.argv.includes("--weekly"));
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, summary);
  console.log(summary);
  if (failures.length) process.exitCode = 1;
}
