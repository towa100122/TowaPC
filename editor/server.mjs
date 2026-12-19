import { randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import {
  basename,
  extname,
  isAbsolute,
  relative,
  resolve,
  sep,
} from "node:path";
import { parseCsv, stringifyCsv } from "../csv.js";
import {
  csvSchemas,
  newsTagLabels,
  productColors,
  productTypeLabels,
  englishFields,
  englishSiteKeys,
  translationKey,
} from "../site-schema.js";

const root = resolve(import.meta.dirname, "..");
const editorRoot = resolve(root, "editor");
const previewPort = 4174;
const editorPort = Number(process.env.TOWAPC_EDITOR_PORT || 4175);
const csrfToken = randomBytes(32).toString("base64url");
const allowedOrigins = new Set([
  `http://127.0.0.1:${editorPort}`,
  `http://localhost:${editorPort}`,
]);
const datasets = {
  news: "news.csv",
  act: "act.csv",
  products: "products.csv",
  site: "site.csv",
  officialContacts: "site.csv",
  history: "history.csv",
  members: "members.csv",
  partners: "partners.csv",
  contacts: "contacts.csv",
};
const documents = {
  terms: "terms.md",
  privacy: "privacy.md",
  englishTerms: "en/terms.md",
  englishPrivacy: "en/privacy.md",
};
const englishFile = resolve(root, "data/en/content.json");
const isOfficialContact = ({ key }) =>
  key === "contactUrl" || /^(?:socials|labels)\./.test(key);
const uploadRules = {
  image: {
    directory: "assets/uploads",
    extensions: new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]),
  },
  attachment: {
    directory: "files",
    extensions: new Set([
      ".pdf",
      ".txt",
      ".md",
      ".docx",
      ".xlsx",
      ".pptx",
      ".zip",
    ]),
  },
};
const previewRootFiles = new Set([
  "accessibility-menu.js",
  "index.html",
  "404.html",
  "analytics.js",
  "app-v2.js",
  "blog.js",
  "appearance-settings.js",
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
  "favicon.png",
  "apple-touch-icon.png",
  "robots.txt",
  "sitemap.xml",
]);
const previewRootDirectories = new Set([
  "about",
  "appearance",
  "assets",
  "contact",
  "cooperation",
  "en",
  "files",
  "information",
  "join",
  "members",
  "act",
  "blog",
  "news",
  "privacy",
  "product",
  "products",
  "sitetree",
  "styles",
  "terms",
]);

function json(value, status = 200) {
  return Response.json(value, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

function isInside(directory, target) {
  const path = relative(directory, target);
  return (
    path === "" ||
    (!isAbsolute(path) && path !== ".." && !path.startsWith(`..${sep}`))
  );
}

function isLocalHost(request, port) {
  const host = request.headers.get("host") || "";
  return (
    host === `127.0.0.1:${port}` || host.toLowerCase() === `localhost:${port}`
  );
}

function isPreviewPathAllowed(path) {
  const localPath = relative(root, path);
  if (
    !localPath ||
    isAbsolute(localPath) ||
    localPath === ".." ||
    localPath.startsWith(`..${sep}`)
  ) {
    return false;
  }
  const normalized = localPath.replaceAll("\\", "/");
  const rootDirectory = normalized.split("/")[0];
  return (
    previewRootFiles.has(normalized) ||
    previewRootDirectories.has(rootDirectory)
  );
}

function previewHeaders(contentType = "text/plain; charset=utf-8") {
  return {
    "cache-control": "no-store",
    "content-type": contentType,
    "x-content-type-options": "nosniff",
  };
}

function sameToken(value) {
  const supplied = Buffer.from(String(value || ""));
  const expected = Buffer.from(csrfToken);
  return (
    supplied.length === expected.length && timingSafeEqual(supplied, expected)
  );
}

function allowWrite(request) {
  return (
    allowedOrigins.has(request.headers.get("origin") || "") &&
    sameToken(request.headers.get("x-towapc-csrf"))
  );
}

function safeName(value) {
  const extension = extname(value).toLowerCase();
  const stem = basename(value, extension)
    .normalize("NFKC")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${stem || `file-${Date.now()}`}${extension}`;
}

async function atomicWrite(path, content) {
  const temporary = `${path}.${process.pid}.tmp`;
  await writeFile(temporary, content, "utf8");
  await rename(temporary, path);
}

async function readState() {
  const english = JSON.parse(await readFile(englishFile, "utf8"));
  const result = {
    datasets: {},
    documents: {},
    schemas: csvSchemas,
    files: { ...datasets, ...documents },
    englishFields,
    englishSiteKeys,
    csrfToken,
  };
  for (const [name, file] of Object.entries(datasets)) {
    if (name === "officialContacts") continue;
    const rows = parseCsv(
      await readFile(resolve(root, "data", file), "utf8"),
    ).rows;
    result.datasets[name] =
      name === "site" ? rows.filter((row) => !isOfficialContact(row)) : rows;
    if (name === "site")
      result.datasets.officialContacts = rows.filter(isOfficialContact);
  }
  for (const [name, [key]] of Object.entries(englishFields)) {
    for (const row of result.datasets[name]) {
      const identity = translationKey(row[key]);
      row.english = Object.hasOwn(english[name], identity)
        ? english[name][identity]
        : {};
    }
  }
  for (const row of result.datasets.site) {
    if (englishSiteKeys.includes(row.key))
      row.english = {
        value: row.key.startsWith("about.")
          ? english.about[row.key.slice(6)] || ""
          : english[row.key] || "",
      };
  }
  for (const [name, file] of Object.entries(documents)) {
    result.documents[name] = await readFile(
      resolve(root, "data", file),
      "utf8",
    );
  }
  result.options = {
    tag: newsTagLabels,
    type: productTypeLabels,
    color: Object.fromEntries(productColors.map((value) => [value, value])),
    colored: { y: "有効", n: "無効" },
    pinned: { "": "固定しない", y: "先頭に固定" },
    textColor: { black: "黒", white: "白" },
  };
  return result;
}

async function save(request) {
  const body = await request.json();
  if (body.kind === "document") {
    const file = Object.hasOwn(documents, body.name)
      ? documents[body.name]
      : undefined;
    if (!file || typeof body.content !== "string")
      return json({ error: "保存対象が不正です。" }, 400);
    await atomicWrite(
      resolve(root, "data", file),
      body.content.replace(/\r\n/g, "\n"),
    );
    return finishSave(file, body.check === true);
  }
  const file = Object.hasOwn(datasets, body.name)
    ? datasets[body.name]
    : undefined;
  const headers = file ? csvSchemas[file] : null;
  if (!headers || !Array.isArray(body.rows))
    return json({ error: "保存対象が不正です。" }, 400);
  let rows = body.rows.map((row) =>
    Object.fromEntries(
      headers.map((header) => [header, String(row[header] ?? "")]),
    ),
  );
  if (
    file === "act.csv" &&
    rows.some(
      (row) =>
        !(
          /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.id) &&
          /^\d{4}\.\d{2}\.\d{2}$/.test(row.date) &&
          row.title.trim() &&
          row.author.trim() &&
          row.body.trim()
        ),
    )
  )
    return json(
      {
        error:
          "記事の識別子、日付（YYYY.MM.DD）、執筆者、タイトル、本文を確認してください。",
      },
      400,
    );
  if (file === "site.csv") {
    const existing = parseCsv(
      await readFile(resolve(root, "data", file), "utf8"),
    ).rows;
    const editingContacts = body.name === "officialContacts";
    if (rows.some((row) => isOfficialContact(row) !== editingContacts))
      return json(
        {
          error:
            "公式連絡先とサイト基本情報は、それぞれの編集画面で保存してください。",
        },
        400,
      );
    if (editingContacts) {
      const expected = existing
        .filter(isOfficialContact)
        .map((row) => row.key)
        .sort();
      const actual = rows.map((row) => row.key).sort();
      if (JSON.stringify(expected) !== JSON.stringify(actual))
        return json(
          { error: "公式連絡先の項目名や件数は変更できません。" },
          400,
        );
    }
    const edited = rows.slice();
    rows = existing
      .map((row) =>
        isOfficialContact(row) === editingContacts ? edited.shift() : row,
      )
      .filter(Boolean)
      .concat(edited);
  }
  const name = body.name;
  const csvPath = resolve(root, "data", file);
  let englishUpdate;
  if (
    (name === "site" || Object.hasOwn(englishFields, name)) &&
    (body.rows.length === 0 ||
      body.rows.some((row) => Object.hasOwn(row, "english")))
  ) {
    const source = await readFile(englishFile, "utf8");
    const english = JSON.parse(source);
    if (name === "site") {
      for (const row of body.rows) {
        if (
          !englishSiteKeys.includes(row.key) ||
          typeof row.english?.value !== "string"
        )
          continue;
        const text = row.english.value.trim();
        if (row.key.startsWith("about."))
          english.about[row.key.slice(6)] = text;
        else english[row.key] = text;
      }
    } else {
      const [key, ...fields] = englishFields[name];
      const existing = parseCsv(
        await readFile(resolve(root, "data", file), "utf8"),
      ).rows;
      const entries = new Map(Object.entries(english[name]));
      if (!body.rows.every((row) => Object.hasOwn(row, "english"))) {
        return json(
          { error: "エディタを再読み込みしてから保存してください。" },
          400,
        );
      }
      for (const row of existing) entries.delete(translationKey(row[key]));
      const seen = new Set();
      for (const row of body.rows) {
        const identity = translationKey(String(row[key] ?? ""));
        if (!identity || seen.has(identity))
          return json(
            { error: "翻訳と対応付ける項目名が空欄、または重複しています。" },
            400,
          );
        seen.add(identity);
        const values = fields.flatMap((field) => {
          const value = row.english?.[field];
          return typeof value === "string" && value.trim()
            ? [[field, value.trim()]]
            : [];
        });
        if (values.length) entries.set(identity, Object.fromEntries(values));
      }
      english[name] = Object.fromEntries(entries);
    }
    if (JSON.stringify(english) !== JSON.stringify(JSON.parse(source))) {
      englishUpdate = JSON.stringify(english, null, 2) + "\n";
    }
  }
  const previousCsv = englishUpdate ? await readFile(csvPath, "utf8") : null;
  await atomicWrite(csvPath, stringifyCsv(headers, rows));
  if (englishUpdate) {
    try {
      await atomicWrite(englishFile, englishUpdate);
    } catch (error) {
      await atomicWrite(csvPath, previousCsv);
      throw error;
    }
  }
  return finishSave(file, body.check === true);
}

async function upload(request) {
  const form = await request.formData();
  const kind = String(form.get("kind") || "");
  const file = form.get("file");
  const rule = uploadRules[kind];
  if (!rule || !file || typeof file.arrayBuffer !== "function")
    return json({ error: "ファイル指定が不正です。" }, 400);
  if (file.size > 20 * 1024 * 1024)
    return json({ error: "20MB以下のファイルを選んでください。" }, 400);
  const name = safeName(file.name);
  if (!rule.extensions.has(extname(name).toLowerCase()))
    return json({ error: "この拡張子は使用できません。" }, 400);
  const directory = resolve(root, rule.directory);
  await mkdir(directory, { recursive: true });
  const target = resolve(directory, name);
  if (!isInside(directory, target) || relative(directory, target) === "")
    return json({ error: "保存先が不正です。" }, 400);
  const temporary = `${target}.${process.pid}.tmp`;
  await Bun.write(temporary, file);
  await rename(temporary, target);
  return json({
    ok: true,
    path: `/${rule.directory.replaceAll("\\", "/")}/${name}`,
    name: file.name,
  });
}

async function runCommands(commands) {
  const outputs = [];
  for (const command of commands) {
    const process = Bun.spawn(["bun", "run", command], {
      cwd: root,
      stdout: "pipe",
      stderr: "pipe",
    });
    const [stdout, stderr, exitCode] = await Promise.all([
      new Response(process.stdout).text(),
      new Response(process.stderr).text(),
      process.exited,
    ]);
    outputs.push(`$ bun run ${command}\n${stdout}${stderr}`);
    if (exitCode !== 0) return { ok: false, output: outputs.join("\n") };
  }
  return { ok: true, output: outputs.join("\n") };
}

const checkCommands = ["format", "sync-pages", "check"];

async function finishSave(file, check) {
  const preview = await runCommands(check ? checkCommands : ["sync-pages"]);
  return json({ ok: true, file: `data/${file}`, preview });
}

async function runChecks() {
  const result = await runCommands(checkCommands);
  return json(result, result.ok ? 200 : 400);
}

let pendingWrite = Promise.resolve();
function queueSiteUpdate(task) {
  const result = pendingWrite.then(task);
  pendingWrite = result.catch(() => {});
  return result;
}

const staticFiles = {
  "/": "index.html.tmpl",
  "/editor.js": "editor.js",
  "/writing.js": "writing.js",
  "/legal-markdown.js": "../legal-markdown.js",
  "/site-data.js": "../site-data.js",
  "/csv.js": "../csv.js",
  "/site-schema.js": "../site-schema.js",
  "/editor.css": "editor.css",
};

const previewTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".ttf": "font/ttf",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
};

try {
  Bun.serve({
    hostname: "127.0.0.1",
    port: previewPort,
    async fetch(request) {
      if (!isLocalHost(request, previewPort)) {
        return new Response("Forbidden", {
          status: 403,
          headers: previewHeaders(),
        });
      }
      const url = new URL(request.url);
      let requestedPath = decodeURIComponent(url.pathname).replace(/^\/+/, "");
      if (!requestedPath || requestedPath.endsWith("/"))
        requestedPath += "index.html";
      const path = resolve(root, requestedPath);
      if (!isInside(root, path) || !isPreviewPathAllowed(path)) {
        return new Response("Forbidden", {
          status: 403,
          headers: previewHeaders(),
        });
      }
      const file = Bun.file(path);
      if (await file.exists()) {
        return new Response(file, {
          headers: previewHeaders(
            previewTypes[extname(path).toLowerCase()] ||
              "application/octet-stream",
          ),
        });
      }
      return new Response(Bun.file(resolve(root, "404.html")), {
        status: 404,
        headers: previewHeaders(previewTypes[".html"]),
      });
    },
  });
  console.log(`TowaPC Preview: http://127.0.0.1:${previewPort}/`);
} catch {
  console.warn(
    `Preview port ${previewPort} is already in use. The editor will continue.`,
  );
}

Bun.serve({
  hostname: "127.0.0.1",
  port: editorPort,
  async fetch(request) {
    const url = new URL(request.url);
    if (!isLocalHost(request, editorPort))
      return new Response("Forbidden", { status: 403 });
    try {
      if (request.method === "GET" && staticFiles[url.pathname])
        return new Response(
          await readFile(resolve(editorRoot, staticFiles[url.pathname])),
          {
            headers: {
              "cache-control": "no-store",
              "content-type": url.pathname.endsWith(".js")
                ? "text/javascript; charset=utf-8"
                : url.pathname.endsWith(".css")
                  ? "text/css; charset=utf-8"
                  : "text/html; charset=utf-8",
            },
          },
        );
      if (request.method === "GET" && url.pathname === "/api/state")
        return json(await readState());
      if (request.method === "POST" && !allowWrite(request))
        return json({ error: "OriginまたはCSRF tokenが不正です。" }, 403);
      if (request.method === "POST" && url.pathname === "/api/save")
        return await queueSiteUpdate(() => save(request));
      if (request.method === "POST" && url.pathname === "/api/upload")
        return await upload(request);
      if (request.method === "POST" && url.pathname === "/api/check")
        return await queueSiteUpdate(runChecks);
      return new Response("Not found", { status: 404 });
    } catch (error) {
      return json({ error: error.message }, 500);
    }
  },
});

console.log(`TowaPC Editor: http://127.0.0.1:${editorPort}/`);
