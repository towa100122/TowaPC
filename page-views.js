import {
  escapeHtml,
  safeContactUrl,
  safeHttpUrl,
  safeImageSource,
  site,
} from "./site-data.js";
import { renderArticleBody, renderLegalMarkdown } from "./legal-markdown.js";
import { newsTagLabels, productTypeLabels } from "./site-schema.js";
import { shareLinks, brandIcon, icon, image, textWithBreaks } from "./ui.js";

export const routes = [
  ["/", "Home"],
  ["/products", "Products"],
  ["/news", "News"],
  ["/blog", "Blog"],
  ["/about", "About"],
  ["/cooperation", "Cooperation"],
  ["/members", "Members"],
  ["/contact", "Contact"],
  ["/join", "Join"],
];

function plainText(value) {
  return escapeHtml(
    String(value ?? "")
      .replace(/\\n/g, " ")
      .replace(/\s+/g, " "),
  );
}

function newsExcerpt(item) {
  const text = String(item.summary || item.body || "")
    .replace(/\\n/g, "\n")
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:#{1,6}\s+|[-*+>]\s+|\d+\.\s+)/, ""))
    .join(" ")
    .replace(/!?(?:\[([^\]]+)\]\([^)]+\))/g, "$1")
    .replace(/[*_`~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const characters = Array.from(text);
  return escapeHtml(
    characters.length > 120 ? characters.slice(0, 120).join("") + "…" : text,
  );
}

function externalAttributes(url) {
  return /^https?:/i.test(url) ? ' target="_blank" rel="noopener"' : "";
}

function productArt(product) {
  return `<div class="product-art ${escapeHtml(product.color)}">
    ${image(product.image, product.name, "product-image")}
  </div>`;
}

function pinnedFirst(items) {
  return [
    ...items.filter((item) => item.pinned === "y"),
    ...items.filter((item) => item.pinned !== "y"),
  ];
}

function pinnedMark(item) {
  return item.pinned === "y" ? '<span class="pin-mark">固定</span> ' : "";
}

function productPrimaryAction(product) {
  const destination = parseRelatedLinks(product.links)[0];
  return destination
    ? `<a class="project-move" href="${escapeHtml(destination.url)}" target="_blank" rel="noopener">${escapeHtml(destination.label)} ${icon("right")}</a>`
    : `<span class="project-move is-disabled">リンク準備中 ${icon("right")}</span>`;
}

function productDetails(product) {
  return `<button class="product-detail-action" type="button" data-project-id="${escapeHtml(product.id)}" aria-label="${escapeHtml(product.name)}の詳細を表示">詳細</button>`;
}

function productHeading(product) {
  const title = `<h3>${pinnedMark(product)}${escapeHtml(product.name)}</h3>`;
  const typeLabel = productTypeLabels[product.type];
  const tag = typeLabel
    ? `<span class="product-meta"><span class="badge" data-tag="${escapeHtml(product.type)}">${escapeHtml(typeLabel)}</span><span class="card-heading-separator" aria-hidden="true">・</span></span>`
    : "";
  return `<div class="card-heading">${tag}${title}</div>`;
}

function productGridCard(product) {
  return `<article class="product floating" data-project-card="${escapeHtml(product.id)}"${product.language === "ja" ? ' lang="ja"' : ""}>
    ${productArt(product)}
    <div class="product-copy">
      ${productHeading(product)}
      <p class="product-description">${plainText(product.description)}</p>
      <div class="product-row-actions">
        ${productDetails(product)}
        ${productPrimaryAction(product)}
      </div>
    </div>
  </article>`;
}

function productListRow(product) {
  return `<article class="product-row floating" data-project-card="${escapeHtml(product.id)}"${product.language === "ja" ? ' lang="ja"' : ""}>
    ${productArt(product)}
    <div class="product-copy">
      ${productHeading(product)}
      <p class="product-description">${plainText(product.description)}</p>
      <div class="product-row-actions">
        ${productDetails(product)}
        ${productPrimaryAction(product)}
      </div>
    </div>
  </article>`;
}

function productCards(items) {
  return `<div class="grid">${items.map(productGridCard).join("")}</div>`;
}

function productRows(items) {
  return `<div class="product-list">${items
    .map(productListRow)
    .join("")}</div>`;
}

export function productView() {
  return "grid";
}

export function productResults(items, view) {
  if (!items.length)
    return '<div class="empty-state">該当する製品はありません。</div>';
  const ordered = pinnedFirst(items);
  return view === "list" ? productRows(ordered) : productCards(ordered);
}

export function newsView() {
  return "grid";
}

export function newsResults(items, view) {
  if (!items.length)
    return '<div class="empty-state">該当するお知らせはありません。</div>';
  const ordered = pinnedFirst(items);
  return view === "list" ? newsRows(ordered) : newsCards(ordered);
}

function newsBadge(item) {
  if (item.author) return blogTags(item);
  const tag = String(item.tag || "").toLowerCase();
  return `<span class="badge ${escapeHtml(tag)}" data-tag="${escapeHtml(tag)}">${escapeHtml(newsTagLabels[tag] || item.tag)}</span>`;
}

function parseRelatedLinks(value) {
  return String(value || "")
    .replace(/\\n/g, "\n")
    .split(/;;|\r?\n/)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const separator = entry.indexOf("|");
      if (separator < 1) return null;
      const label = entry.slice(0, separator).trim();
      const url = safeHttpUrl(entry.slice(separator + 1).trim());
      return label && url ? { label, url } : null;
    })
    .filter(Boolean);
}

function parseAttachments(value) {
  return String(value || "")
    .replace(/\\n/g, "\n")
    .split(/;;|\r?\n/)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const separator = entry.indexOf("|");
      const label = separator > 0 ? entry.slice(0, separator).trim() : "";
      const path = separator > 0 ? entry.slice(separator + 1).trim() : "";
      if (!label || !/^\/files\/[a-zA-Z0-9._-]+$/.test(path)) return null;
      const extension = path.split(".").pop()?.toUpperCase() || "FILE";
      return { label, path, extension, size: site.attachmentMeta[path] || "" };
    })
    .filter(Boolean);
}

function compactNewsRows(items) {
  return items
    .map(
      (item) =>
        `<a class="news-row" href="/news/${escapeHtml(item.id)}/">
          <span class="news-meta">${newsBadge(item)}<time>${escapeHtml(item.date)}</time></span>
          <span class="news-title">${pinnedMark(item)}${escapeHtml(item.title)}</span>
          <span class="arrow">${icon("right")}</span>
        </a>`,
    )
    .join("");
}

function newsArt(item, imageClass) {
  return item.image
    ? image(item.image, "", imageClass)
    : `<span>${icon("bell")}</span>`;
}

function newsCardHeading(item) {
  const title = `<h2>${pinnedMark(item)}${escapeHtml(item.title)}</h2>`;
  const meta = `<div class="news-meta">${newsBadge(item)}<time>${escapeHtml(item.date)}</time><span class="card-heading-separator" aria-hidden="true">・</span></div>`;
  return `<div class="card-heading">${meta}${title}</div>`;
}

export function newsRows(items) {
  return `<div class="news-list-view">${items
    .map(
      (item) =>
        `<a class="news-list-row floating" href="/news/${escapeHtml(item.id)}/" aria-label="${escapeHtml(item.title)}"${item.language === "ja" ? ' lang="ja"' : ""}>
          <div class="news-list-art">${newsArt(item, "news-list-image")}</div>
          <div class="news-list-copy">
            ${newsCardHeading(item)}
            <p>${newsExcerpt(item)}</p>
            <span class="news-list-more">詳しく見る ${icon("right")}</span>
          </div>
        </a>`,
    )
    .join("")}</div>`;
}

export function newsCards(items, section = "news") {
  const cards = items
    .map(
      (
        item,
      ) => `<a class="news-card floating" ${section === "act" ? `data-author="${escapeHtml(item.author)}" data-tags="${escapeHtml(JSON.stringify(articleTags(item)))}"` : ""} href="/${section}/${escapeHtml(item.id)}/" aria-label="${escapeHtml(item.title)}"${item.language === "ja" ? ' lang="ja"' : ""}>
        <div class="news-card-art">${newsArt(item, "news-card-image")}</div>
        <div class="news-card-copy">
          ${newsCardHeading(item)}
          ${item.author ? `<small class="act-author">${escapeHtml(item.author)}</small>` : ""}
          <p>${newsExcerpt(item)}</p>
          <span class="news-card-more">詳しく見る ${icon("right")}</span>
        </div>
      </a>`,
    )
    .join("");
  return `<div class="news-grid">${cards}</div>`;
}

export function pageHero(
  title,
  subtitle,
  extraClass = "",
  parent = null,
  tools = "",
) {
  const breadcrumbs = parent
    ? `<a href="/">Home</a> / <a href="${escapeHtml(parent.href)}">${escapeHtml(parent.label)}</a> / ${escapeHtml(title)}`
    : `<a href="/">Home</a> / ${escapeHtml(title)}`;
  return `<section class="page-hero ${extraClass}">
    <div class="wrap">
      <div class="breadcrumbs">${breadcrumbs}</div>
      ${tools ? '<div class="catalog-hero-row"><div>' : ""}
      ${extraClass === "act-hero" ? `<h1 class="act-heading">${escapeHtml(title)} <img src="/assets/towapc-wordmark.svg" alt="TowaPC" width="362" height="67"></h1>` : `<h1>${escapeHtml(title)}</h1>`}
      <p>${escapeHtml(subtitle)}</p>
      ${tools ? "</div>" + tools + "</div>" : ""}
    </div>
  </section>`;
}

function home(language) {
  const quickLinks = [
    ["products", "Products", "私たちの製品の紹介", "lavender", "grid"],
    ["about", "About", "TowaPCについて", "mint", "about"],
    ["contact", "Contact", "お問い合わせ", "pink", "mail"],
    ["join", "Join", "私たちの一員になる", "cream", "join"],
  ]
    .map(
      ([path, label, subtitle, color, type]) =>
        `<a href="/${path}/" class="quick-link floating ${color}">
          ${icon(type)}
          <div><strong>${label}</strong><small>${subtitle}</small></div>
          <span class="arrow">${icon("right")}</span>
        </a>`,
    )
    .join("");
  const heroSource = safeImageSource(site.hero);
  return `<section class="hero">
    ${heroSource ? `<img class="hero-background" src="${escapeHtml(heroSource)}" alt="夕焼けに染まる街並み" fetchpriority="high">` : ""}
    <h1>${escapeHtml(site.headline)}</h1>
  </section>
  <div class="wrap">
    ${language === "en" ? '<p class="english-beta-notice"><mark><strong>English beta.</strong></mark> Translations may be inaccurate, and some features may not work as expected.</p>' : ""}
    <section class="intro floating">
      <h2>What’s TowaPC?</h2>
      <p>${escapeHtml(site.description)}</p>
      <a class="text-link" href="/about/">TowaPCについて ${icon("right")}</a>
    </section>
    <section class="news-strip floating">
      <div class="news-heading">
        <a class="news-label" href="/news/">${icon("bell")}News</a>
        <a class="news-all text-link" href="/news/">すべて見る ${icon("right")}</a>
      </div>
      <div class="news-list">${compactNewsRows(pinnedFirst(site.news).slice(0, 3))}</div>
    </section>
    <section class="quick-links">${quickLinks}</section>
    <section class="section home-products-section">
      <div class="section-heading">
        <h2>Our products</h2>
        <a class="text-link" href="/products/">すべての製品を見る ${icon("right")}</a>
      </div>
      ${productCards(pinnedFirst(site.products).slice(0, 3))}
    </section>
  </div>`;
}

function catalogSearch(label) {
  return `<div role="search">
    <label class="catalog-search">
      ${icon("search")}
      <input type="search" placeholder="検索" aria-label="${label}を検索" data-catalog-search>
    </label>
  </div>`;
}

function catalogSort(kind) {
  return `<label class="catalog-sort" title="並び順">${icon("sort")}
    <select data-catalog-sort aria-label="並び順">
      <option value="default">標準</option>
      <option value="az">A → Z</option>
      <option value="za">Z → A</option>
      <option value="kana">五十音順</option>
      <option value="kana-reverse">逆五十音順</option>
      <option value="views"${site.catalogViews[kind] ? "" : " disabled"}>${site.catalogViews[kind] ? "閲覧数順" : "閲覧数順（集計準備中）"}</option>
    </select>
  </label>`;
}

function products() {
  const view = productView();
  const filters = [["all", "すべて"], ...Object.entries(productTypeLabels)]
    .map(
      ([value, label]) =>
        `<button class="filter ${value === "all" ? "active" : ""}" ${value === "all" ? "" : `data-tag="${value}"`} data-filter="${value}" aria-pressed="${value === "all"}">${label}</button>`,
    )
    .join("");
  return `${pageHero("Products", "私たちの製品の紹介", "", null, catalogSearch("製品"))}
    <section class="section wrap products-section">
      <div class="product-toolbar">
        <div class="filters">${filters}</div>
        <div class="catalog-toolbar-actions">
          <div class="view-switch" role="group" aria-label="製品の表示形式">
          <button class="view-button ${view === "grid" ? "active" : ""}" data-product-view="grid" aria-pressed="${view === "grid"}">${icon("grid")}グリッド</button>
          <button class="view-button ${view === "list" ? "active" : ""}" data-product-view="list" aria-pressed="${view === "list"}">${icon("list")}リスト</button>
          </div>
          ${catalogSort("product")}
        </div>
      </div>
      <div id="product-results">${productResults(site.products, view)}</div>
    </section>`;
}

function news() {
  const view = newsView();
  const filters = [["all", "すべて"], ...Object.entries(newsTagLabels)]
    .map(
      ([value, label]) =>
        `<button class="filter ${value === "all" ? "active" : ""}" ${value === "all" ? "" : `data-tag="${value}"`} data-news-filter="${escapeHtml(value)}" aria-pressed="${value === "all"}">${escapeHtml(label)}</button>`,
    )
    .join("");
  return `${pageHero("News", "TowaPCからのお知らせ", "", null, catalogSearch("お知らせ"))}
    <section class="section wrap news-section">
      <div class="news-toolbar">
        <div class="filters">${filters}</div>
        <div class="catalog-toolbar-actions">
          <div class="view-switch" role="group" aria-label="お知らせの表示形式">
          <button class="view-button ${view === "grid" ? "active" : ""}" data-news-view="grid" aria-pressed="${view === "grid"}">${icon("grid")}グリッド</button>
          <button class="view-button ${view === "list" ? "active" : ""}" data-news-view="list" aria-pressed="${view === "list"}">${icon("list")}リスト</button>
          </div>
          ${catalogSort("news")}
        </div>
      </div>
      <div id="news-results">${newsResults(site.news, view)}</div>
    </section>`;
}

function historyDate(date) {
  const parts = date.match(/^(小学校|\d{4}年)(?=\d)(.+)$/);
  return parts
    ? `${escapeHtml(parts[1])}<br>${escapeHtml(parts[2])}`
    : textWithBreaks(date);
}

function historyCards() {
  return site.history
    .map((event) => {
      const colored =
        event.colored === "y" && /^#[0-9a-f]{6}$/i.test(event.color);
      const textColor = event.textColor === "white" ? "#fff" : "#171916";
      const style = colored
        ? ` style="--history-background:${escapeHtml(event.color)};--history-text:${textColor}"`
        : "";
      return `<article class="history-card floating${colored ? " is-colored" : ""}"${style}>
        <time>${historyDate(event.date)}</time>
        <div><h3>${escapeHtml(event.title)}</h3><p>${textWithBreaks(event.description)}</p></div>
      </article>`;
    })
    .join("");
}

function about() {
  const logo = safeImageSource(site.logo) || "/assets/TowaPC.svg";
  const history = historyCards();
  return `${pageHero("About", "TowaPCについて")}
    <section class="section wrap about-page">
      <div class="article floating about-summary">
        <div class="about-heading">
          <img class="about-logo" src="${escapeHtml(logo)}" alt="TowaPC">
        </div>
        <p class="about-summary-copy">${escapeHtml(site.description)}</p>
        ${site.about.statement ? `<p class="about-summary-copy">${escapeHtml(site.about.statement)}</p>` : ""}
        <nav class="about-links about-actions" aria-label="TowaPCについてのリンク">
          <a class="soft-button" href="/members/"><span>TowaPCのメンバー</span>${icon("right")}</a>
          <a class="soft-button" href="/cooperation/"><span>協力関係がある団体・個人</span>${icon("right")}</a>
          <a class="soft-button" href="/join/"><span>私たちの一員になる</span>${icon("right")}</a>
        </nav>
      </div>
      ${
        history
          ? `<section class="about-section history-section">
        <div class="section-heading"><h2>History</h2></div>
        <div class="history-timeline">${history}</div>
      </section>`
          : ""
      }
      ${
        site.about.originTitle && site.about.originBody
          ? `<section class="about-section origin-section">
        <div class="origin-content">
          <h2>${escapeHtml(site.about.originTitle)}</h2>
          <p>${textWithBreaks(site.about.originBody)}</p>
        </div>
      </section>`
          : ""
      }
    </section>`;
}

function join() {
  const logo = safeImageSource(site.logo) || "/assets/TowaPC.svg";
  const url = safeHttpUrl(site.joinUrl);
  const action = url
    ? `<a class="cta" href="${escapeHtml(url)}">参加はこちらから</a>`
    : '<button class="cta join-pending" type="button" disabled>現在準備中です</button>';
  return `${pageHero("Join", "私たちの一員になる")}
    <section class="section wrap join-section">
      <div class="join-box floating">
        <img class="join-logo" src="${escapeHtml(logo)}" alt="TowaPC" width="485" height="100">
        <h2>TowaPC のメンバーになる</h2>
        <p>TowaPCのメンバーになるには、まずは以下のリンクから私たちのDiscordサーバーに参加してください。<br>その後、　サポートカテゴリー＞メンバーになる　チャンネルに進んで、チケットを作成してください。</p>
        ${action}
      </div>
    </section>`;
}

function directory(kind) {
  const cooperation = kind === "cooperation";
  const list = cooperation ? site.partners : site.members;
  const title = cooperation ? "Cooperation" : "Members";
  const subtitle = cooperation
    ? "協力関係がある団体・個人"
    : "TowaPCのメンバー";
  const entries = list
    .map((item, index) => {
      const kind = cooperation ? "partner" : "member";
      const imageClass = cooperation ? "company-logo" : "member-image";
      return `<button class="directory-card ${kind}-card floating" type="button" data-${kind}-index="${index}" aria-label="${escapeHtml(item.name)}の詳細を表示">
        ${image(item.image, item.name, `directory-image ${imageClass}`)}
        <div class="directory-copy">
          <div class="directory-heading">
            <h2>${escapeHtml(item.name)}</h2>
            ${item.role ? `<span class="directory-role">${escapeHtml(item.role)}</span>` : ""}
          </div>
          <p>${escapeHtml(item.description || "")}</p>
        </div>
        <span class="directory-more">詳細 ${icon("popup")}</span>
      </button>`;
    })
    .join("");
  const emptyState = `<div class="empty-state floating">
    ${icon(cooperation ? "link" : "people")}
    <p>${cooperation ? "掲載する団体・個人" : "メンバー情報"}を準備しています。</p>
    <small>dataフォルダーのCSVから追加できます。</small>
  </div>`;
  return `${pageHero(title, subtitle, "", { label: "About", href: "/about/" })}
    <section class="section wrap">
      <div class="directory-list">${entries || emptyState}</div>
    </section>`;
}

function coreContactCards() {
  const contacts = [
    ["youtube", "YouTube", site.socials.youtube, site.labels.youtube],
    ["x", "X", site.socials.x, site.labels.x],
    ["discord", "Discord", site.socials.discord, site.labels.discord],
    ["mail", "Email", site.contactUrl, site.labels.contact],
  ];
  return contacts
    .map(([type, label, value, detail]) => {
      const url = type === "mail" ? safeContactUrl(value) : safeHttpUrl(value);
      const contactIcon = type === "mail" ? icon(type) : brandIcon(type);
      if (!url) {
        return `<button id="${type}" class="contact-card floating pending" type="button" aria-label="${label}：URL準備中">
          ${contactIcon}<div><h2>${label}</h2><p>URL準備中</p></div>${icon("right")}
        </button>`;
      }
      if (type === "mail") {
        const address = url.replace(/^mailto:/i, "");
        return `<div id="${type}" class="contact-card contact-card-email floating">
          ${contactIcon}<div><h2>${label}</h2><p>${escapeHtml(detail || address)}</p></div>
          <div class="contact-card-actions">
            <button class="contact-copy" type="button" data-copy-email="${escapeHtml(address)}" aria-label="メールアドレスをコピー">${icon("copy")}</button>
            <a class="contact-arrow" href="${escapeHtml(url)}" aria-label="メールを開く">${icon("right")}</a>
          </div>
        </div>`;
      }
      return `<a id="${type}" class="contact-card floating" href="${escapeHtml(url)}"${externalAttributes(url)}>
        ${contactIcon}<div><h2>${label}</h2><p>${escapeHtml(detail || "公式ページ")}</p></div>${icon("right")}
      </a>`;
    })
    .join("");
}

function additionalContactCards() {
  return site.contacts
    .map((contact) => {
      const url = safeContactUrl(contact.url);
      if (!url) return "";
      return `<a class="contact-card contact-card-extra floating" href="${escapeHtml(url)}"${externalAttributes(url)}>
        ${icon("link")}
        <div><h2>${escapeHtml(contact.label)}</h2><p>${escapeHtml(contact.description || contact.url)}</p></div>
        ${icon("right")}
      </a>`;
    })
    .join("");
}

function contact() {
  return `${pageHero("Contact", "お問い合わせ・公式リンク")}
    <section class="section wrap">
      <div class="contact-grid">${coreContactCards()}${additionalContactCards()}</div>
    </section>`;
}

function articleTags(item) {
  return [
    ...new Set(
      (item.tags || "")
        .split(/[,、]/)
        .map((tag) => tag.trim())
        .filter(Boolean),
    ),
  ];
}
function blogPosts() {
  return [...site.act].sort((a, b) => b.date.localeCompare(a.date));
}
function tagTint(tag) {
  const palette = ["写真", "日記", "開発", "防災", "デザイン"];
  const known = palette.indexOf(tag);
  if (known >= 0) return known;
  return Array.from(tag).reduce(
    (sum, char) => (sum * 31 + char.codePointAt(0)) % 5,
    0,
  );
}
function blogTags(item, linked = false) {
  return articleTags(item)
    .map((tag) => {
      const label = "#" + escapeHtml(tag);
      const attributes = `class="badge act-tag" data-tint="${tagTint(tag)}"`;
      return linked
        ? `<a ${attributes} href="/blog/?tag=${encodeURIComponent(tag)}">${label}</a>`
        : `<span ${attributes}>${label}</span>`;
    })
    .join("");
}
function authorIcon(name) {
  const member = site.members.find((person) => person.name === name);
  const src = safeImageSource(member?.image);
  return src
    ? `<img src="${escapeHtml(src)}" alt="" width="52" height="52">`
    : icon("people");
}
function blogEntry(item) {
  return `<a class="blog-entry news-card floating" data-author="${escapeHtml(item.author)}" data-tags="${escapeHtml(JSON.stringify(articleTags(item)))}" data-body="${escapeHtml(item.body)}" href="/blog/${escapeHtml(item.id)}/"${item.language === "ja" ? ' lang="ja"' : ""}>
 <div class="blog-cover">${item.image ? image(item.image, "", "blog-photo") : icon("file")}</div>
 <div class="blog-copy"><time>${escapeHtml(item.date)}</time><h2>${escapeHtml(item.title)}</h2><p>${newsExcerpt(item)}</p>
 <div class="blog-credit"><strong>${authorIcon(item.author)}${escapeHtml(item.author)}</strong><div class="blog-tags">${blogTags(item)}</div></div></div></a>`;
}
function act() {
  const posts = blogPosts();
  const hero = pageHero("Act to", "TowaPCのブログ", "act-hero");
  if (!posts.length)
    return (
      hero +
      '<section class="section wrap news-section"><p>記事はまだありません。</p></section>'
    );
  const authors = [...new Set(posts.map((post) => post.author))];
  const tags = [...new Set(posts.flatMap(articleTags))];
  return (
    hero +
    `<section class="section wrap news-section" data-act>
 <div class="blog-head"><h2 class="blog-heading">記事一覧</h2>
 <label class="blog-search">${icon("search")}<input type="search" aria-label="記事を検索" placeholder="記事を検索" data-blog-search></label></div>
 <div class="blog-filters">
 <label>執筆者<select data-author><option value="">全員</option>${authors.map((name) => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join("")}</select></label>
 <div class="blog-picker" role="group" aria-label="タグ"><button type="button" data-pick="" aria-pressed="true">すべて</button>${tags.map((tag) => `<button type="button" data-tint="${tagTint(tag)}" data-pick="${escapeHtml(tag)}" aria-pressed="false">#${escapeHtml(tag)}</button>`).join("")}</div>
 </div><div class="blog-results"><span role="status" data-count></span><button hidden type="button" data-reset>条件をクリア</button></div>
 <div class="blog-feed">${posts.map(blogEntry).join("")}</div></section>`
  );
}
function blogByline(item) {
  return `<a class="act-byline" href="/blog/?author=${encodeURIComponent(item.author)}">${authorIcon(item.author)}
 <span><small>この記事の執筆者</small><strong>${escapeHtml(item.author)}</strong></span>
 <span class="author-posts">記事一覧 ${icon("right")}</span></a>`;
}
function adjacentArticles(item) {
  const posts = blogPosts();
  const index = posts.indexOf(item);
  if (posts.length < 2) return "";
  const link = (post, label) =>
    post
      ? `<a href="/blog/${escapeHtml(post.id)}/"><small>${label}</small><strong>${escapeHtml(post.title)}</strong></a>`
      : "";
  return `<nav class="blog-adjacent" aria-label="前後の記事">${link(posts[index + 1], "前の記事")}${link(posts[index - 1], "次の記事")}</nav>`;
}
function detail(kind, id, language) {
  if (!["act", "news"].includes(kind)) return missing();
  const blog = kind === "act";
  const section = blog ? "blog" : kind;
  const item = site[kind].find((entry) => entry.id === id);
  if (!item) return missing();
  const links = parseRelatedLinks(item.links);
  const attachments = parseAttachments(item.attachments);
  const linkButtons = links.length
    ? `<div class="related-links">${links
        .map(
          ({ label, url }) =>
            `<a class="cta item-url" href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(label)} ${icon("right")}</a>`,
        )
        .join("")}</div>`
    : "";
  const title = item.title;
  const copy = `<div class="detail-copy">
    <h2>${escapeHtml(title)}</h2>
    <div class="category detail-category"><time datetime="${escapeHtml(item.date.replaceAll(".", "-"))}">${escapeHtml(item.date)}</time>${blog ? blogTags(item, true) : newsBadge(item)}</div>
    <div class="news-article-body">${renderArticleBody(item.body)}</div>
    ${
      attachments.length
        ? `<section class="news-attachments" aria-label="添付ファイル"><h3>Attachments</h3>${attachments
            .map(
              (
                attachment,
              ) => `<a class="file-attachment" href="${escapeHtml(attachment.path)}" download>
          ${icon("file")}<span><strong>${escapeHtml(attachment.label)}</strong><small>${escapeHtml(attachment.extension)}${attachment.size ? ` · ${escapeHtml(attachment.size)}` : ""}</small></span>${icon("download")}
        </a>`,
            )
            .join("")}</section>`
        : ""
    }
    ${blog ? blogByline(item) : ""}
    ${shareLinks(title, (language === "en" ? "/en" : "") + "/" + section + "/" + id + "/")}
    ${blog ? adjacentArticles(item) : ""} <div class="detail-actions">
      <a class="text-link back-link" href="/${section}/">${icon("left")} ${blog ? "記事一覧へ" : "一覧に戻る"}</a>
      ${linkButtons}
    </div>
  </div>`;
  const content = `${image(item.image, item.title, "article-image")}${copy}`;
  const moreLabel = blog ? "ほかの記事" : "ほかのお知らせ";
  const otherNews = site[kind].filter((entry) => entry.id !== id);
  if (blog) {
    const tags = new Set(articleTags(item));
    const score = (post) =>
      articleTags(post).filter((tag) => tags.has(tag)).length;
    otherNews
      .sort((a, b) => score(b) - score(a) || b.date.localeCompare(a.date))
      .splice(4);
  }
  const sidebar = otherNews.length
    ? `<aside class="article-sidebar" aria-label="${moreLabel}">
        <h2>${moreLabel}</h2>
        ${otherNews
          .map(
            (entry) => `<a href="/${section}/${escapeHtml(entry.id)}/">
              <strong>${escapeHtml(entry.title)}</strong>
              <span>${escapeHtml(entry.date)} ${newsBadge(entry)}</span>
            </a>`,
          )
          .join("")}
      </aside>`
    : "";
  return `${blog ? pageHero("Act to", "TowaPCのブログ", "act-hero") : pageHero("News", "お知らせ")}
    <section class="section wrap detail-layout${blog ? " blog-reading" : ""}">
      <article class="article floating news-article">${item.language === "ja" ? `<p class="translated-content-note">This article is available in Japanese.</p><div lang="ja">${content}</div>` : content}</article>
      ${sidebar}
    </section>`;
}

function legalPage(kind) {
  const privacy = kind === "privacy";
  const title = privacy ? "Privacy Policy" : "Terms of Service";
  const subtitle = privacy ? "プライバシーポリシー" : "利用規約";
  const content = renderLegalMarkdown(
    privacy ? site.legal.privacy : site.legal.terms,
  );
  return `<section class="page-hero">
    <div class="wrap">
      <div class="breadcrumbs"><a href="/">Home</a> / ${escapeHtml(title)}</div>
      <p class="page-hero-title">${escapeHtml(title)}</p>
      <p>${escapeHtml(subtitle)}</p>
    </div>
  </section>
    <section class="section wrap">
      <article class="article legal-document floating">
        ${content}
      </article>
    </section>`;
}

export function missing() {
  return `<section class="section wrap not-found">
    <div class="not-found-card floating">
      <button class="not-found-number" type="button" aria-label="404" data-shred-trigger>404</button>
      <h1 class="not-found-label">Not found</h1>
      <p class="not-found-copy">ページが見つかりませんでした。</p>
    </div>
  </section>`;
}

export function siteTree(groups) {
  return `${pageHero("サイト一覧", "TowaPC.comのページへのリンク")}
    <section class="section wrap site-tree">
      ${groups
        .map(
          ({ label, links }) => `<div class="article floating">
        <h2>${escapeHtml(label)}</h2>
        <ul>${links.map(({ path, title }) => `<li><a href="${escapeHtml(path)}">${escapeHtml(title)} <code>${escapeHtml(path)}</code></a></li>`).join("")}</ul>
      </div>`,
        )
        .join("")}
    </section>`;
}

export function renderPage(route, id, appearanceView, language = "ja") {
  if (id) return detail(route, id, language);
  const pages = {
    "": () => home(language),
    products,
    news,
    act,
    about,
    appearance: appearanceView,
    join,
    cooperation: () => directory("cooperation"),
    members: () => directory("members"),
    contact,
    terms: () => legalPage("terms"),
    privacy: () => legalPage("privacy"),
  };
  return (pages[route] || missing)();
}

export function renderFooterLinks() {
  return routes
    .filter(([path]) => path !== "/contact")
    .map(
      ([path, title]) =>
        `<a href="${path === "/" ? "/" : `${path}/`}">${title}</a>`,
    )
    .join("");
}

export function renderFooterContacts() {
  const core = [
    ["youtube", "YouTube", safeHttpUrl(site.socials.youtube)],
    ["x", "X", safeHttpUrl(site.socials.x)],
    ["discord", "Discord", safeHttpUrl(site.socials.discord)],
    [
      "mail",
      "Email",
      safeContactUrl(site.contactUrl) ? "/contact/#mail" : "/contact/",
    ],
  ]
    .filter(([, , url]) => url)
    .map(([type, label, url]) => {
      const contactIcon = type === "mail" ? icon("mail") : brandIcon(type);
      return `<a class="footer-contact-icon footer-contact-${type}" href="${escapeHtml(url)}"${externalAttributes(url)} aria-label="${label}">${contactIcon}</a>`;
    })
    .join("");
  const additional = site.contacts
    .map((contact) => {
      const url = safeContactUrl(contact.url);
      return url
        ? `<a href="${escapeHtml(url)}"${externalAttributes(url)}>${escapeHtml(contact.label)}</a>`
        : "";
    })
    .join("");
  return `<div class="footer-contact-icons">${core}</div>${additional}`;
}
