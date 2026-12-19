import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { loadEnglishContent, loadSiteDataFromDisk } from "./load-site-data.mjs";
import { localizeMarkup } from "../locale.js";
import { buildThemePalettes } from "./build-theme-palettes.mjs";
import {
  getPageDescriptors,
  getPageFiles,
  getRedirectDescriptors,
} from "./site-files.mjs";

const root = resolve(import.meta.dirname, "..");
await buildThemePalettes(root);
const template = await readFile(
  resolve(root, "templates/page.html.tmpl"),
  "utf8",
);
const themeBootstrap = await readFile(
  resolve(root, "theme-bootstrap.js"),
  "utf8",
);
const styleFiles = [
  ...template.matchAll(/href="\/((?:styles|assets)\/[^"?]+\.css)/g),
].map((match) => match[1]);
const publicScriptFiles = [
  "accessibility-menu.js",
  "analytics.js",
  "app-v2.js",
  "blog.js",
  "styles/blog.css",
  "appearance-settings.js",
  "assets/theme-palettes.js",
  "cookie-consent.js",
  "csv.js",
  "easter-eggs.js",
  "legal-markdown.js",
  "locale.js",
  "member-dialog.js",
  "page-views.js",
  "project-dialog.js",
  "site-data.js",
  "site-schema.js",
  "theme-bootstrap.js",
  "ui.js",
];
const assetSources = await Promise.all(
  [...styleFiles, ...publicScriptFiles, "assets/TowaPC.svg"].map((file) =>
    readFile(resolve(root, file), "utf8"),
  ),
);
const assetVersion = createHash("sha256")
  .update(
    assetSources.map((source) => source.replace(/\r\n/g, "\n")).join("\n"),
  )
  .digest("hex")
  .slice(0, 12);
const data = await loadSiteDataFromDisk(root);
const english = await loadEnglishContent(root, data);

globalThis.location = new URL("https://towapc.com/");
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const [{ site, safeImageSource }, views, appearance, ui] = await Promise.all([
  import("../site-data.js"),
  import("../page-views.js"),
  import("../appearance-settings.js"),
  import("../ui.js"),
]);
Object.assign(site, data);

function escapeAttribute(value) {
  return String(value).replace(
    /[&<>"]/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character],
  );
}

function headerNavigation() {
  const routes = [
    ["", "Home", "home"],
    ["products", "Products", "grid"],
    ["news", "News", "file"],
    ["blog", "Blog", "list"],
    ["about", "About", "about"],
    ["contact", "Contact", "mail"],
  ];
  return `<span class="nav-selection"></span>${routes
    .map(
      ([path, label, icon]) =>
        `<a href="/${path ? `${path}/` : ""}" data-route="${path}">${ui.icon(icon)}${label}</a>`,
    )
    .join("")}`;
}

function pathFor(file) {
  return `/${file.replace(/index\.html$/, "")}`;
}

function canonicalFor(page) {
  return new URL(pathFor(page.file), location.origin).href;
}

function renderDocument(page) {
  const isEnglish = page.language === "en";
  const content = isEnglish ? english : data;
  Object.assign(site, content);
  const article = page.id
    ? content[page.route].find((item) => item.id === page.id)
    : null;
  const label =
    article?.title ||
    (isEnglish && page.route === "sitetree" ? "Site directory" : page.title);
  const title = `TowaPC — ${label}`;
  const routeDescriptions = {
    products: "TowaPCの製品と開発プロジェクトを紹介します。",
    act: "TowaPCのブログ",
    news: "TowaPCからの最新のお知らせです。",
    about: "TowaPCの考え方、歩み、名前の由来を紹介します。",
    members: "TowaPCのメンバーを紹介します。",
    cooperation: "TowaPCと協力関係がある団体・個人を紹介します。",
    contact: "TowaPCの公式リンクとお問い合わせ先です。",
    join: "TowaPC Communityへの参加方法です。",
    terms: "TowaPC.comの利用規約です。",
    privacy: "TowaPC.comのプライバシーポリシーです。",
    appearance: "TowaPC.comの外観をこの端末向けに調整できます。",
    sitetree: "TowaPC.comのページ一覧です。",
    404: "お探しのページは見つかりませんでした。",
  };
  const englishDescriptions = {
    products: "Explore products and development projects from TowaPC.",
    act: "The TowaPC blog",
    news: "The latest news from TowaPC.",
    about: "Learn about TowaPC, our history, and our name.",
    members: "Meet the TowaPC team.",
    cooperation: "Meet the groups and people we work with.",
    contact: "Find TowaPC's official links and contact details.",
    join: "Learn how to join TowaPC Community.",
    terms: "Read the TowaPC.com Terms of Service.",
    privacy: "Read the TowaPC.com Privacy Policy.",
    appearance: "Customize your view of TowaPC.com.",
    sitetree: "Find pages on TowaPC.com.",
    404: "The page could not be found.",
  };
  const description = (
    article?.body.replace(/\\n/g, " ").replace(/\s+/g, " ") ||
    (isEnglish ? englishDescriptions : routeDescriptions)[page.route] ||
    content.description
  ).slice(0, 160);
  const canonical = canonicalFor(page);
  const japanesePath = pathFor(isEnglish ? page.file.slice(3) : page.file);
  const alternate = `/en${japanesePath}`;
  const languagePicker = `<details class="site-language">
    <summary aria-label="${isEnglish ? "Language: English" : "言語：日本語"}">${isEnglish ? "English" : "日本語"}</summary>
    <ul class="site-language-options">
      <li><a href="${japanesePath}" hreflang="ja" lang="ja"${isEnglish ? "" : ' aria-current="true"'}>日本語</a></li>
      <li><a href="${alternate}" hreflang="en" lang="en"${isEnglish ? ' aria-current="true"' : ""}>English</a></li>
    </ul>
  </details>`;
  const languageMeta =
    page.id &&
    english[page.route].find((item) => item.id === page.id)?.language === "ja"
      ? ""
      : `<link rel="alternate" hreflang="ja" href="https://towapc.com${japanesePath}"><link rel="alternate" hreflang="en" href="https://towapc.com${alternate}">`;
  const localizedPages = pages.filter(
    (entry) => entry.language === page.language,
  );
  const body =
    page.route === "sitetree"
      ? views.siteTree([
          {
            label: "ページ",
            links: localizedPages
              .filter((entry) => !entry.id)
              .map(({ file, title }) => ({ path: pathFor(file), title })),
          },
          {
            label: "お知らせの記事",
            links: localizedPages
              .filter((entry) => entry.route === "news" && entry.id)
              .map(({ file, id, title }) => ({
                path: pathFor(file),
                title:
                  content.news.find((item) => item.id === id)?.title || title,
              })),
          },
          {
            label: "Blog",
            links: localizedPages
              .filter((p) => p.route === "act" && p.id)
              .map(({ file, id, title }) => ({
                path: pathFor(file),
                title: content.act.find((a) => a.id === id)?.title || title,
              })),
          },
          {
            label: "旧URL",
            links: redirects.map(({ file, target }) => ({
              path: pathFor(file),
              title: `${target} へ移動`,
            })),
          },
        ])
      : views.renderPage(
          page.route,
          page.id,
          appearance.renderAppearanceLab,
          page.language,
        );
  const aboutChild = ["members", "cooperation"].includes(page.route);
  const homeLink = page.route
    ? `<div class="page-home-link wrap"><a class="text-link" href="${aboutChild ? "/about/" : "/"}">${ui.icon("left")} ${aboutChild ? "Aboutに戻る" : "ホームに戻る"}</a></div>`
    : "";
  const replacements = {
    "{{SITE_LOGO}}": escapeAttribute(
      (safeImageSource(content.logo) || "/assets/TowaPC.svg").replace(
        /^\/assets\/TowaPC\.svg$/,
        `/assets/TowaPC.svg?v=${assetVersion}`,
      ),
    ),
    "{{LANGUAGE}}": page.language,
    "{{TITLE}}": escapeAttribute(title),
    "{{DESCRIPTION}}": escapeAttribute(description),
    "{{ROBOTS_META}}":
      ["404", "sitetree"].includes(page.route) || article?.language === "ja"
        ? '<meta name="robots" content="noindex" />'
        : "",
    "{{CANONICAL}}": escapeAttribute(canonical),
    "{{HEADER_NAV}}": headerNavigation(),
    "{{MENU_ICON}}": ui.icon("menu"),
    "{{MENU_CLOSE_ICON}}": ui.icon("close"),
    "{{BACK_TOP_ICON}}": ui.icon("up"),
    "{{BLOG_ASSETS}}":
      page.route === "act"
        ? `<link rel="stylesheet" href="/styles/blog.css?v=${assetVersion}"><script type="module" src="/blog.js?v=${assetVersion}"></script>`
        : "",
    "{{MAIN}}": body + homeLink,
    "{{FOOTER_LINKS}}": views.renderFooterLinks(),
    "{{FOOTER_CONTACTS}}": views.renderFooterContacts(),
    "{{ASSET_VERSION}}": assetVersion,
    "{{SITE_DATA}}": JSON.stringify(embeddedDataFor(page, content)).replaceAll(
      "<",
      "\\u003c",
    ),
    "/*__THEME_BOOTSTRAP__*/": themeBootstrap.trim(),
  };
  const markup = Object.entries(replacements)
    .reduce(
      (html, [placeholder, value]) => html.replaceAll(placeholder, value),
      template,
    )
    .replace(/[ \t]+$/gm, "");
  return localizeMarkup(markup, page.language)
    .replaceAll("{{FOOTER_LANGUAGE}}", languagePicker)
    .replaceAll("{{LANGUAGE_META}}", languageMeta);
}

function embeddedDataFor(page, content) {
  const {
    products,
    act,
    news,
    partners,
    members,
    history,
    legal,
    attachmentMeta,
    catalogViews,
    ...shared
  } = content;
  const embedded = { ...shared };
  if (page.route === "products" || (page.route === "news" && !page.id)) {
    const kind = page.route === "products" ? "product" : "news";
    embedded.catalogViews = { [kind]: catalogViews[kind] };
  }
  if (["", "products"].includes(page.route)) embedded.products = products;
  if (["", "news"].includes(page.route)) {
    embedded.news =
      page.route === "news" && page.id
        ? news
            .filter((item) => item.id === page.id)
            .concat(news.filter((item) => item.id !== page.id).slice(0, 4))
        : news;
    embedded.attachmentMeta = attachmentMeta;
  }
  if (page.route === "about") embedded.history = history;
  if (page.route === "members") embedded.members = members;
  if (page.route === "cooperation") embedded.partners = partners;
  if (page.route === "terms") embedded.legal = { terms: legal.terms };
  if (page.route === "privacy") embedded.legal = { privacy: legal.privacy };
  return embedded;
}

function redirectDocument(target) {
  const englishRedirect = target.startsWith("/en/");
  const url = new URL(target, location.origin).href;
  const safeUrl = escapeAttribute(url);
  return `<!doctype html>
<html lang="${englishRedirect ? "en" : "ja"}">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${englishRedirect ? "Page moved" : "ページを移動しました"} — TowaPC</title>
    <link rel="canonical" href="${safeUrl}">
    <meta http-equiv="refresh" content="0;url=${safeUrl}">
    <script>location.replace(${JSON.stringify(url)});</script>
  </head>
  <body><p>ページを移動しました。<a href="${safeUrl}">${englishRedirect ? "Open the new page" : "新しいページを開く"}</a></p></body>
</html>
`;
}

const [pages, redirects] = await Promise.all([
  getPageDescriptors(root),
  getRedirectDescriptors(root),
]);
for (const page of pages) {
  const target = resolve(root, page.file);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, renderDocument(page), "utf8");
}
for (const redirect of redirects) {
  const target = resolve(root, redirect.file);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, redirectDocument(redirect.target), "utf8");
}

const sitemapRoutes = new Set([
  "",
  "products",
  "news",
  "act",
  "about",
  "cooperation",
  "members",
  "contact",
  "join",
  "terms",
  "privacy",
  "appearance",
]);
const sitemapUrls = pages
  .filter(
    (page) =>
      sitemapRoutes.has(page.route) &&
      !(
        page.language === "en" &&
        page.id &&
        english[page.route].find((item) => item.id === page.id)?.language ===
          "ja"
      ),
  )
  .map((page) => `  <url><loc>${canonicalFor(page)}</loc></url>`)
  .join("\n");
await writeFile(
  resolve(root, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls}
</urlset>
`,
  "utf8",
);
await writeFile(
  resolve(root, "robots.txt"),
  `User-agent: *
Allow: /

Sitemap: https://towapc.com/sitemap.xml
`,
  "utf8",
);

const expected = new Set(await getPageFiles(root));
for (const section of [
  "products",
  "news",
  "product",
  "information",
  "act",
  "en/act",
  "blog",
  "en/blog",
  "en/news",
]) {
  const sectionPath = resolve(root, section);
  const entries = await readdir(sectionPath, { withFileTypes: true }).catch(
    () => [],
  );
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const page = `${section}/${entry.name}/index.html`;
    if (!expected.has(page))
      await rm(resolve(sectionPath, entry.name), { recursive: true });
  }
}

console.log(
  `${pages.length}ページと${redirects.length}リダイレクトを更新しました。`,
);
