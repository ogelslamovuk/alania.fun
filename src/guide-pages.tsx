import { renderToStaticMarkup } from "react-dom/server";
import { Guide } from "./Guide";
import { siteUrl } from "./data/content";
import { guides, type GuideArticle } from "./data/guides";
import { structuredData } from "./structured-data";

const hub = "Путеводитель по Осетии";
const base = siteUrl + "guide/";
const href = (item: GuideArticle) => base + item.slug + "/";

function pageData(guide?: GuideArticle) {
  const title = guide?.title ?? hub;
  const url = guide ? href(guide) : base;
  const summary = guide?.summary ?? "Как выбрать рейсы на выходные в Осетии, сколько стоит поездка в горы и куда съездить из Владикавказа на полдня или на целый день.";
  const image = siteUrl + "images/" + (guide?.photo ?? "fiagdon-summer") + ".jpg";
  const alt = guide?.alt ?? "Солнечная долина Фиагдона со стороны Цмити";
  const crumbs = [[siteUrl, "alania.fun"], [base, hub]];
  if (guide) crumbs.push([url, title]);

  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      ...structuredData["@graph"].filter(item => ["Person", "Service", "WebSite"].includes(item["@type"])),
      {
        "@type": guide ? "WebPage" : "CollectionPage", "@id": url, url,
        name: title, description: summary, inLanguage: "ru-RU", primaryImageOfPage: image,
        isPartOf: { "@id": guide ? base : siteUrl + "#website" },
        breadcrumb: { "@id": url + "#breadcrumbs" },
        mainEntity: { "@id": url + (guide ? "#article" : "#list") },
        mentions: { "@id": siteUrl + "#service" },
      },
      {
        "@type": "BreadcrumbList", "@id": url + "#breadcrumbs",
        itemListElement: crumbs.map(([item, name], i) => ({
          "@type": "ListItem", position: i + 1, name, item,
        })),
      },
      ...(guide ? [{
        "@type": "Article", "@id": url + "#article", mainEntityOfPage: { "@id": url },
        headline: title, description: summary, inLanguage: "ru-RU", image,
        articleSection: guide.group, citation: guide.source?.[1],
        about: { "@type": "Place", name: "Северная Осетия — Алания" },
        hasPart: { "@id": url + "#questions" },
      }, {
        "@type": "FAQPage", "@id": url + "#questions",
        mainEntity: guide.faq.map(([name, text]) => ({
          "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text },
        })),
      }] : [{
        "@type": "ItemList", "@id": url + "#list",
        itemListElement: guides.map((item, i) => ({
          "@type": "ListItem", position: i + 1, name: item.title, url: href(item),
        })),
      }]),
    ],
  };
  return { title, url, summary, image, alt, graph };
}

// Guides are native documents with ordinary links. The landing app never hydrates them.
export function guidePages(template: string) {
  const css = template.match(/<link rel="stylesheet"[^>]+>/g);
  const metrika = template.match(/<script>\s*window\.__YANDEX_METRIKA_ID__[\s\S]+?<\/script>/)?.[0];
  if (!css?.length || !metrika) throw Error("Missing built CSS or analytics");
  return [undefined, ...guides].map(guide => {
    const { title, url, summary, image, alt, graph } = pageData(guide);
    const head = renderToStaticMarkup(<>
      <title>{title + " — alania.fun"}</title>
      <meta name="description" content={summary}/>
      <link rel="canonical" href={url}/>
      <meta property="og:url" content={url}/>
      <meta property="og:title" content={title}/>
      <meta property="og:description" content={summary}/>
      <meta property="og:type" content={guide ? "article" : "website"}/>
      <meta property="og:site_name" content="alania.fun"/>
      <meta property="og:locale" content="ru_RU"/>
      <meta property="og:image" content={image}/>
      <meta property="og:image:alt" content={alt}/>
      <meta name="twitter:card" content="summary_large_image"/>
      <meta name="twitter:title" content={title}/>
      <meta name="twitter:description" content={summary}/>
      <meta name="twitter:image" content={image}/>
    </>);
    const body = renderToStaticMarkup(<Guide guide={guide}/>);
    const schema = JSON.stringify(graph).replaceAll("<", "\\u003c");
    const html = `<!doctype html>
<html lang="ru"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
${head}
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="preload" as="font" href="/fonts/source-sans-3-cyrillic.woff2" type="font/woff2" crossorigin>
${css.join("\n").replaceAll('href="./assets/', 'href="/assets/')}
<script type="application/ld+json">${schema}</script>
${metrika}
<script defer src="/guide-clicks.js"></script>
</head><body data-guide="${guide?.slug ?? "index"}">${body}</body></html>\n`;
    return { url, html };
  });
}
