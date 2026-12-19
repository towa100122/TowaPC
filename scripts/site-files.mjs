import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseCsv } from "../csv.js";

const basePages = [
  ["index.html", "", "", "Home"],
  ["404.html", "404", "", "Not found"],
  ["about/index.html", "about", "", "About"],
  ["appearance/index.html", "appearance", "", "Appearance Lab"],
  ["contact/index.html", "contact", "", "Contact"],
  ["cooperation/index.html", "cooperation", "", "Cooperation"],
  ["join/index.html", "join", "", "Join"],
  ["members/index.html", "members", "", "Members"],
  ["products/index.html", "products", "", "Products"],
  ["blog/index.html", "act", "", "Blog"],
  ["news/index.html", "news", "", "News"],
  ["privacy/index.html", "privacy", "", "Privacy Policy"],
  ["terms/index.html", "terms", "", "Terms of Service"],
  ["sitetree/index.html", "sitetree", "", "サイト一覧"],
];

export async function getPageDescriptors(root) {
  const news = parseCsv(
    await readFile(resolve(root, "data/news.csv"), "utf8"),
  ).rows;
  const act = parseCsv(
    await readFile(resolve(root, "data/act.csv"), "utf8"),
  ).rows;
  const ids = new Set();
  for (const { id } of act) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || ids.has(id))
      throw new Error("act.csv: invalid or duplicate id: " + id);
    ids.add(id);
  }
  const pages = [
    ...act.map(({ id, title }) => ({
      file: "blog/" + id + "/index.html",
      route: "act",
      id,
      title,
    })),
    ...basePages.map(([file, route, id, title]) => ({
      file,
      route,
      id,
      title,
    })),
    ...news.map((item) => ({
      file: `news/${item.id}/index.html`,
      route: "news",
      id: item.id,
      title: item.title,
      description: item.body.replace(/\\n/g, " ").replace(/\s+/g, " "),
    })),
  ];
  return [
    ...pages.map((page) => ({ ...page, language: "ja" })),
    ...pages.map((page) => ({
      ...page,
      language: "en",
      file: `en/${page.file}`,
    })),
  ];
}

export async function getRedirectDescriptors(root) {
  const actIds = (await getPageDescriptors(root))
    .filter((page) => page.route === "act" && page.language === "ja" && page.id)
    .map((page) => page.id);
  const news = parseCsv(
    await readFile(resolve(root, "data/news.csv"), "utf8"),
  ).rows;
  return [
    ...["", "en/"].flatMap((prefix) =>
      ["", ...actIds.map((id) => id + "/")].map((part) => ({
        file: prefix + "act/" + part + "index.html",
        target: "/" + prefix + "blog/" + part,
      })),
    ),
    { file: "product/index.html", target: "/products/" },
    { file: "information/index.html", target: "/news/" },
    ...news.map((item) => ({
      file: `information/${item.id}/index.html`,
      target: `/news/${item.id}/`,
    })),
  ];
}

export async function getPageFiles(root) {
  const [pages, redirects] = await Promise.all([
    getPageDescriptors(root),
    getRedirectDescriptors(root),
  ]);
  return [...pages, ...redirects].map(({ file }) => file);
}
