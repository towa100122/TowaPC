import {
  cp,
  lstat,
  mkdir,
  readFile,
  readdir,
  realpath,
  rm,
  writeFile,
} from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { getPageFiles } from "./site-files.mjs";

const root = resolve(import.meta.dirname, "..");
const output = resolve(root, "dist", "lab");
if (relative(root, output) !== join("dist", "lab"))
  throw new Error("Invalid Lab output directory");
await mkdir(dirname(output), { recursive: true });
if (
  (await realpath(dirname(output))) !== join(await realpath(root), "dist") ||
  (
    await lstat(output).catch((error) => {
      if (error.code !== "ENOENT") throw error;
      return null;
    })
  )?.isSymbolicLink()
)
  throw new Error("Lab output must stay inside this checkout");
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

const publicRoutes =
  /^\/(?:$|(?:en|about|appearance|contact|cooperation|information|join|members|news|privacy|product|products|sitetree|terms|styles|assets|files)(?=\/|[?#]|$)|[^/]+\.(?:js|html|png)(?=[?#]|$))/;
const toLab = (url) => {
  const path = url.replace(/^https:\/\/towapc\.com(?=\/)/, "");
  return publicRoutes.test(path) ? "/lab" + path : url;
};
const isolateStorage = (source) =>
  source.replace(
    /towapc-(?=appearance-v1|temporary-theme|accessibility-v1|cookie-consent|nav-(?:from|skip|active-until)|\$\{kind\}-view)/g,
    "towapc-lab-",
  );

for (const dir of ["assets", "files", "styles"]) {
  await cp(resolve(root, dir), resolve(output, dir), { recursive: true });
}
for (const file of await readdir(resolve(output, "styles"))) {
  if (!file.endsWith(".css")) continue;
  const target = resolve(output, "styles", file);
  const source = await readFile(target, "utf8");
  await writeFile(
    target,
    source.replace(
      /url\((["']?)(\/(?!\/)[^)"']+)\1\)/g,
      (_, quote, path) => `url(${quote}${toLab(path)}${quote})`,
    ),
  );
}

const home = await readFile(resolve(root, "index.html"), "utf8");
const importMap = JSON.parse(
  home.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1],
);
const scripts = [
  "app-v2.js",
  ...Object.keys(importMap.imports)
    .map((path) => path.slice(1))
    .filter((path) => !path.includes("/") && path !== "analytics.js"),
];
for (const file of new Set(scripts)) {
  await writeFile(
    resolve(output, file),
    isolateStorage(await readFile(resolve(root, file), "utf8")),
  );
}
for (const file of ["favicon.png", "apple-touch-icon.png"]) {
  await cp(resolve(root, file), resolve(output, file));
}

function labPage(html) {
  return isolateStorage(html)
    .replace(/<html\b/, '<html data-site-base="/lab"')
    .replace(/<meta name="robots"[^>]*>\s*/g, "")
    .replace(
      "</head>",
      '  <meta name="robots" content="noindex, nofollow">\n</head>',
    )
    .replace(/<script\s+src="\/analytics\.js"\s*><\/script>/g, "")
    .replace(/<script type="importmap">([\s\S]*?)<\/script>/g, (_, json) => {
      const { imports } = JSON.parse(json);
      delete imports["/analytics.js"];
      return `<script type="importmap">${JSON.stringify({ imports: Object.fromEntries(Object.entries(imports).map(([key, value]) => [toLab(key), toLab(value)])) })}</script>`;
    })
    .replace(
      /(<link\b[^>]*rel="(?:canonical|alternate)"[^>]*>)|\b(href|src)="([^"]*)"/g,
      (whole, metadata, attr, url) => metadata || `${attr}="${toLab(url)}"`,
    )
    .replace(
      /(http-equiv="refresh" content="0;url=)([^"]+)/g,
      (_, prefix, url) => prefix + toLab(url),
    )
    .replace(
      /location\.replace\("(https:\/\/towapc\.com\/[^"]+)"\)/g,
      (_, url) => `location.replace(${JSON.stringify(toLab(url))})`,
    )
    .replace(/[ \t]+$/gm, "");
}

const pages = await getPageFiles(root);
for (const file of pages) {
  const target = resolve(output, file);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, labPage(await readFile(resolve(root, file), "utf8")));
}
console.log(`Lab: ${pages.length} pages in dist/lab`);
