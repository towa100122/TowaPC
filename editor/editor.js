import { setupWriting } from "./writing.js";
const labels = {
  news: "お知らせ",
  act: "Blog（Act to）",
  products: "製品",
  site: "サイト基本情報",
  history: "沿革",
  members: "メンバー",
  partners: "協力団体",
  officialContacts: "公式連絡先（メール・SNS）",
  contacts: "追加の連絡先",
  terms: "利用規約",
  privacy: "プライバシーポリシー",
  englishTerms: "利用規約（参考英訳）",
  englishPrivacy: "プライバシーポリシー（参考英訳）",
};
let state;
let current = "news";
let selected = 0;
let busy = false;
let previewReady = true;
const saved = new Map();
const dataset = document.querySelector("#dataset");
const editor = document.querySelector("#editor");
const status = document.querySelector("#status");
const rowBrowser = document.querySelector("#row-browser");
const rowSearch = document.querySelector("#row-search");
const rowList = document.querySelector("#row-list");
const saveButton = document.querySelector("#save");
const saveCheckButton = document.querySelector("#save-check");
const checkButton = document.querySelector("#check");
const addButton = document.querySelector("#add");
const previewLink = document.querySelector("#preview");
const englishPreview = document.querySelector("#preview-en");
const contactLabels = {
  contactUrl: "お問い合わせ先（メール・URL）",
  "socials.youtube": "YouTubeのURL",
  "socials.x": "XのURL",
  "socials.discord": "DiscordのURL",
  "labels.youtube": "YouTubeの表示名",
  "labels.x": "Xの表示名",
  "labels.discord": "Discordの表示名",
  "labels.contact": "お問い合わせ先の表示名",
};

const fields = {
  id: "識別子",
  date: "日付",
  tag: "タグ",
  author: "執筆者",
  tags: "タグ",
  title: "タイトル",
  body: "本文",
  image: "画像パス",
  links: "関連リンク",
  attachments: "添付ファイル",
  pinned: "固定表示",
  reading: "読み",
  name: "名前",
  category: "カテゴリー",
  type: "種類",
  description: "説明",
  color: "カードの色",
  colored: "色付きカード",
  textColor: "文字色",
  role: "役割",
  url: "URL",
  label: "表示名",
  key: "設定キー",
  value: "設定値",
};

const hints = {
  tags: "複数のタグは「、」で区切ります。",
  body: "見出しは「### 」、箇条書きは「- 」で始めます。",
  id: "半角英小文字・数字・ハイフン。詳細ページのURLに使います。",
  links: "表示名|URL で入力します。複数ある場合は改行で区切ります。",
  attachments:
    "表示名|/files/ファイル名。アップロードすると自動で追加されます。",
  image: "サイト内の画像パス。ファイルを選ぶと自動で入力されます。",
  category: "一覧のタグと絞り込みには「種類」が使われます。",
  reading: "五十音順の並べ替えに使います。",
};

function snapshot(name) {
  return JSON.stringify(
    name in state.documents ? state.documents[name] : state.datasets[name],
  );
}

function isDirty(name = current) {
  return saved.has(name) && saved.get(name) !== snapshot(name);
}

const isArticle = () => current === "act" || current === "news";
const draftKey = () => "towapc-editor-draft:" + current;
const draftOwners = new Set();

function clearDraft() {
  try {
    localStorage.removeItem(draftKey());
    draftOwners.delete(current);
  } catch {
    setStatus("ブラウザの下書きを削除できませんでした。");
  }
}

function updateDraft(dirty) {
  if (!dirty) {
    if (draftOwners.has(current)) clearDraft();
    return;
  }
  try {
    if (!draftOwners.has(current) && localStorage.getItem(draftKey())) {
      setStatus("以前の下書きがあるため、今回の変更は自動保存されません。");
      return;
    }
    localStorage.setItem(
      draftKey(),
      JSON.stringify({
        base: saved.get(current),
        rows: state.datasets[current],
        selected,
        time: Date.now(),
      }),
    );
    draftOwners.add(current);
  } catch {
    setStatus("下書きを保存できません。タブを閉じる前に保存してください。");
  }
}

function showDraft() {
  if (isDirty() || draftOwners.has(current)) return;
  let draft;
  try {
    draft = JSON.parse(localStorage.getItem(draftKey()));
  } catch {
    return;
  }
  if (!Array.isArray(draft?.rows)) return;
  const conflict = draft.base !== saved.get(current);
  const notice = document.createElement("div");
  notice.className = "draft-notice";
  const message = document.createElement("span");
  message.textContent =
    new Date(draft.time).toLocaleString("ja-JP") +
    " の下書きがあります。" +
    (conflict
      ? "保存済みのデータが変わったため、下書きを別ファイルで確認できます。"
      : "");
  const restore = document.createElement("button");
  restore.type = "button";
  restore.textContent = conflict ? "下書きをダウンロード" : "復元";
  restore.onclick = () => {
    if (conflict) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(draft.rows, null, 2)], {
          type: "application/json",
        }),
      );
      a.download = current + "-draft.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      return;
    }
    if (isDirty() && !confirm("現在の未保存の変更を下書きで置き換えますか？"))
      return;
    state.datasets[current] = draft.rows;
    selected = draft.selected || 0;
    draftOwners.add(current);
    render();
  };
  const discard = document.createElement("button");
  discard.type = "button";
  discard.textContent = "破棄";
  discard.onclick = () => {
    if (confirm("この下書きを破棄しますか？")) {
      clearDraft();
      render();
    }
  };
  notice.append(message, restore, discard);
  editor.append(notice);
}
function syncButtons() {
  const dirty = state && isDirty();
  if (state && isArticle()) updateDraft(dirty);
  document.querySelector("#save-state").textContent = dirty
    ? draftOwners.has(current)
      ? "下書き保存済み（ブラウザ内）"
      : "未保存"
    : state
      ? previewReady
        ? "保存済み"
        : "保存済み・プレビュー未更新"
      : "";
  previewLink.setAttribute(
    "aria-disabled",
    String(!state || busy || dirty || !previewReady),
  );
  englishPreview.setAttribute(
    "aria-disabled",
    previewLink.getAttribute("aria-disabled"),
  );
  saveButton.disabled = !dirty || busy;
  saveCheckButton.disabled = !state || busy;
  checkButton.disabled = !state || busy;

  dataset.disabled = !state || busy;
  document.querySelectorAll("[data-section]").forEach((button) => {
    button.disabled = busy;
    button.setAttribute(
      "aria-pressed",
      String(button.dataset.section === current),
    );
    button.classList.toggle("unsaved", isDirty(button.dataset.section));
  });
  rowBrowser.inert = busy;
  editor.inert = busy;
}

function setStatus(message) {
  status.textContent = message;
}

function rowTitle(row, index) {
  return (
    (Object.hasOwn(contactLabels, row.key) ? contactLabels[row.key] : "") ||
    row.title ||
    row.name ||
    row.label ||
    row.key ||
    row.id ||
    `新しい項目 ${index + 1}`
  );
}

function renderRowList() {
  const rows = state.datasets[current];
  rowList.replaceChildren();
  const query = rowSearch.value.trim().toLocaleLowerCase();
  rows.forEach((row, index) => {
    const title = rowTitle(row, index);
    if (!Object.values(row).join(" ").toLocaleLowerCase().includes(query))
      return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "row-picker";

    button.textContent = title;
    const meta = [row.date, row.author, row.tag].filter(Boolean).join(" · ");
    if (meta) {
      const caption = document.createElement("small");
      caption.textContent = meta;
      button.append(caption);
    }
    button.setAttribute("aria-current", index === selected ? "true" : "false");
    button.addEventListener("click", () => {
      selected = index;
      render();
      editor.querySelector("h2")?.focus();
    });
    rowList.append(button);
  });
  if (!rowList.childElementCount) {
    const message = document.createElement("p");
    message.textContent = query
      ? "該当する項目がありません。"
      : "項目はまだありません。";
    rowList.append(message);
  }
}
async function request(path, options) {
  const requestOptions = { ...(options || {}) };
  if (requestOptions.method === "POST" && state?.csrfToken) {
    const headers = new Headers(requestOptions.headers || {});
    headers.set("x-towapc-csrf", state.csrfToken);
    requestOptions.headers = headers;
  }
  const response = await fetch(path, requestOptions);
  const result = await response.json();
  if (!response.ok)
    throw new Error(result.error || result.output || "処理に失敗しました。");
  return result;
}
function fieldControl(row, field, index, english = false) {
  const wrapper = document.createElement("div");
  wrapper.className = `field ${["body", "description", "value", "links", "attachments"].includes(field) ? "wide" : ""}`;
  const label = document.createElement("label");
  label.textContent =
    current === "history" && field === "date"
      ? "日時・学年"
      : fields[field] || field;
  label.htmlFor = `${english ? "en-" : ""}${field}-${index}`;
  wrapper.append(label);
  const options =
    english || (current === "history" && field === "color")
      ? null
      : state.options[field];
  let control;
  if (options) {
    control = document.createElement("select");
    for (const [value, text] of Object.entries(options))
      control.add(new Option(text, value));
  } else if (
    ["body", "description", "value", "links", "attachments"].includes(field)
  )
    control = document.createElement("textarea");
  else {
    control = document.createElement("input");
    control.type = "text";
    if (field === "date" && ["news", "act"].includes(current))
      control.placeholder = "YYYY.MM.DD";
  }
  control.id = label.htmlFor;
  const value = row[field] || "";
  control.value = ["body", "description", "links", "attachments"].includes(
    field,
  )
    ? value.replace(/\\n/g, "\n")
    : value;
  if (current === "officialContacts" && field === "key")
    control.readOnly = true;
  control.addEventListener("input", () => {
    row[field] = control.value;
    syncButtons();
    if (!english) {
      renderRowList();
      const heading = editor.querySelector("h2");
      heading.textContent = rowTitle(row, index);
      updatePreview();
    }
  });

  if (field === "author") {
    const names = document.createElement("datalist");
    names.id = "authors-" + index;
    for (const name of new Set(
      [
        ...state.datasets.members.map((m) => m.name),
        ...state.datasets.act.map((p) => p.author),
      ].filter(Boolean),
    ))
      names.append(new Option(name, name));
    control.setAttribute("list", names.id);
    wrapper.append(names);
  }
  if (field === "body") control.rows = 10;
  wrapper.append(control);
  if (field === "body") setupWriting(control, wrapper);
  if (hints[field] || (current === "history" && field === "color")) {
    const hint = document.createElement("small");
    hint.id = `${control.id}-hint`;
    hint.textContent =
      hints[field] || "色付きカードが有効なときに使う色。例：#91B89D";
    control.setAttribute("aria-describedby", hint.id);
    wrapper.append(hint);
  }
  if (
    !english &&
    (field === "image" || (current === "news" && field === "attachments"))
  ) {
    const upload = document.createElement("input");
    upload.type = "file";
    upload.setAttribute(
      "aria-label",
      field === "image" ? "画像をアップロード" : "添付ファイルをアップロード",
    );
    if (field === "image") upload.accept = ".png,.jpg,.jpeg,.webp,.gif";
    upload.addEventListener("change", () =>
      runAction(async () => {
        if (!upload.files[0]) return;
        const form = new FormData();
        form.set("kind", field === "image" ? "image" : "attachment");
        form.set("file", upload.files[0]);
        setStatus("アップロード中…");
        try {
          const result = await request("/api/upload", {
            method: "POST",
            body: form,
          });
          row[field] =
            field === "image"
              ? result.path
              : [row[field], `${result.name}|${result.path}`]
                  .filter(Boolean)
                  .join(";;");
          control.value = row[field];
          control.dispatchEvent(new Event("input"));
          syncButtons();
          setStatus(
            `${result.path}へ追加しました。保存するとCSVへ反映されます。`,
          );
        } catch (error) {
          setStatus(error.message);
        } finally {
          upload.value = "";
        }
      }),
    );

    wrapper.append(upload);
    if (field === "image") {
      const preview = document.createElement("img");
      preview.alt = "画像プレビュー";
      preview.className = "image-preview";
      const refresh = () => {
        preview.hidden =
          !/^\/assets\/[a-zA-Z0-9_./-]+$/.test(control.value) ||
          control.value.includes("..");
        if (!preview.hidden)
          preview.src = "http://127.0.0.1:4174" + control.value;
      };
      preview.onerror = () => (preview.hidden = true);
      control.addEventListener("input", refresh);
      refresh();
      wrapper.append(preview);
    }
  }
  return wrapper;
}

function updatePreview() {
  const targets = {
    news: "news/",
    act: "blog/",
    products: "products/",
    history: "about/",
    members: "members/",
    partners: "cooperation/",
    contacts: "contact/",
    officialContacts: "contact/",
    terms: "terms/",
    privacy: "privacy/",
    englishTerms: "terms/",
    englishPrivacy: "privacy/",
  };
  const row = state.datasets[current]?.[selected];
  const path =
    ["news", "act"].includes(current) && /^[a-z0-9-]+$/.test(row?.id || "")
      ? `${targets[current]}${row.id}/`
      : current === "site" && row?.key === "joinUrl"
        ? "join/"
        : current === "site" && row?.key?.startsWith("about.")
          ? "about/"
          : targets[current] || "";
  previewLink.href = `http://127.0.0.1:4174/${path}`;
  englishPreview.href = `http://127.0.0.1:4174/en/${path}`;
}

function render() {
  document.querySelector("#title").textContent = labels[current];
  document.querySelector("#file").textContent = `data/${state.files[current]}`;
  editor.replaceChildren();
  if (isArticle()) showDraft();
  updatePreview();
  syncButtons();
  if (current in state.documents) {
    rowBrowser.hidden = true;
    const textarea = document.createElement("textarea");
    textarea.className = "document";
    textarea.setAttribute("aria-label", `${labels[current]}の本文`);
    textarea.value = state.documents[current];
    textarea.addEventListener("input", () => {
      state.documents[current] = textarea.value;
      syncButtons();
    });
    editor.append(textarea);
    return;
  }
  rowBrowser.hidden = false;
  addButton.textContent =
    { news: "お知らせを追加", act: "記事を書く", products: "製品を追加" }[
      current
    ] || "項目を追加";
  addButton.hidden = current === "officialContacts";
  renderRowList();
  const row = state.datasets[current][selected];
  if (!row) {
    const empty = document.createElement("p");
    empty.textContent = `「${addButton.textContent}」から編集を始められます。`;
    editor.append(empty);
    return;
  }
  const card = document.createElement("article");
  card.className = "row";
  const title = document.createElement("h2");
  title.tabIndex = -1;
  title.textContent = rowTitle(row, selected);
  card.append(title);
  state.schemas[state.files[current]].forEach((field) =>
    card.append(fieldControl(row, field, selected)),
  );
  if (row.english) {
    const translations = document.createElement("details");
    translations.className = "english-fields";
    const legend = document.createElement("summary");
    legend.textContent = "英語版を編集";
    const note = document.createElement("p");
    note.textContent = "空欄の項目は日本語の設定を使います。";
    translations.append(legend, note);
    const fields =
      current === "site" ? ["value"] : state.englishFields[current].slice(1);
    for (const field of fields)
      translations.append(fieldControl(row.english, field, selected, true));
    card.append(translations);
  }
  const actions = document.createElement("div");
  actions.className = "row-actions";
  const remove = document.createElement("button");
  remove.type = "button";
  remove.textContent = "この項目を削除";
  remove.addEventListener("click", () => {
    if (
      !confirm(
        `「${rowTitle(row, selected)}」を削除しますか？ 保存するまでファイルには反映されません。`,
      )
    )
      return;
    state.datasets[current].splice(selected, 1);
    selected = Math.max(0, selected - 1);
    render();
    (editor.querySelector("h2") || addButton).focus();
  });
  if (current !== "officialContacts") {
    actions.append(remove);
    card.append(actions);
  }
  editor.append(card);
}
async function load() {
  state = await request("/api/state");
  const contactGroup = document.createElement("optgroup");
  contactGroup.label = "連絡先";
  for (const name of [
    ...Object.keys(state.datasets),
    ...Object.keys(state.documents),
  ]) {
    const item = new Option(labels[name], name);
    if (name === "officialContacts" || name === "contacts")
      contactGroup.append(item);
    else dataset.add(item);
    saved.set(name, snapshot(name));
  }

  dataset.append(contactGroup);
  const shortcuts = document.createElement("nav");
  shortcuts.className = "editor-shortcuts";
  shortcuts.setAttribute("aria-label", "記事と製品");
  for (const [key, text] of [
    ["news", "News"],
    ["act", "Blog"],
    ["products", "Products"],
  ]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    button.addEventListener("click", () => {
      dataset.value = key;
      dataset.dispatchEvent(new Event("change"));
    });
    button.dataset.section = key;
    shortcuts.append(button);
  }
  dataset.after(shortcuts);
  dataset.value = current;
  render();
}
dataset.addEventListener("change", () => {
  current = dataset.value;
  selected = 0;
  rowSearch.value = "";
  setStatus("");
  render();
});
rowSearch.addEventListener("input", renderRowList);
addButton.addEventListener("click", () => {
  const file = state.files[current];
  state.datasets[current].push({
    ...Object.fromEntries(state.schemas[file].map((field) => [field, ""])),
    ...(Object.hasOwn(state.englishFields, current) ? { english: {} } : {}),
  });

  selected = state.datasets[current].length - 1;
  if (["act", "news"].includes(current)) {
    const now = new Date();
    const date = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join(".");
    const row = state.datasets[current][selected];
    row.date = date;
    if (current === "news") row.tag = "new";
    let id = current + "-" + date.replaceAll(".", "-");
    let suffix = 2;
    const base = id;
    while (state.datasets[current].some((entry) => entry.id === id))
      id = base + "-" + suffix++;
    row.id = id;
  }

  rowSearch.value = "";
  render();
  (
    editor.querySelector("[id^=title-]") ||
    editor.querySelector("input, textarea, select")
  )?.focus();
});
async function saveCurrent(check = false) {
  if (!isDirty()) {
    if (check) await checkSaved();
    return;
  }
  setStatus("保存中…");
  const body =
    current in state.documents
      ? { kind: "document", name: current, content: state.documents[current] }
      : { kind: "dataset", name: current, rows: state.datasets[current] };
  const result = await request("/api/save", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...body, check }),
  });
  saved.set(current, snapshot(current));
  if (isArticle() && draftOwners.has(current)) clearDraft();
  previewReady = result.preview.ok;
  if (check || !previewReady) showLog(result.preview.output, !previewReady);
  setStatus(
    previewReady
      ? `${result.file}を保存しました。${check ? "検査に通りました。" : ""} プレビューに反映済みです。`
      : `${result.file}は保存しました。プレビューを更新できませんでした。検査ログを確認してください。`,
  );
}

async function runAction(action) {
  if (!state || busy) return;
  busy = true;
  syncButtons();
  try {
    await action();
  } catch (error) {
    setStatus(error.message);
  } finally {
    busy = false;
    syncButtons();
  }
}

function showLog(text, open) {
  const log = document.querySelector("#check-log");
  document.querySelector("#check-output").textContent = text;
  log.open = open;
  log.hidden = false;
}

async function checkSaved() {
  document.querySelector("#check-log").hidden = true;
  setStatus("整形・ページ生成・検査を実行中…");
  try {
    const result = await request("/api/check", { method: "POST" });
    previewReady = true;
    showLog(result.output, false);
    setStatus("検査に通りました。ローカルプレビューで確認できます。");
  } catch (error) {
    previewReady = false;
    showLog(error.message, true);
    setStatus("検査で問題が見つかりました。検査ログを確認してください。");
  }
}

saveButton.addEventListener("click", () => runAction(saveCurrent));
saveCheckButton.addEventListener("click", () =>
  runAction(() => saveCurrent(true)),
);
checkButton.addEventListener("click", () => runAction(checkSaved));
function verifyPreview(event) {
  if (event.currentTarget.getAttribute("aria-disabled") !== "true") return;
  event.preventDefault();
  if (state && !busy)
    setStatus(
      isDirty()
        ? "保存するとプレビューに反映されます。"
        : "検査からプレビューを更新してください。",
    );
}
previewLink.addEventListener("click", verifyPreview);
englishPreview.addEventListener("click", verifyPreview);
window.addEventListener("beforeunload", (event) => {
  if (![...saved.keys()].some((name) => isDirty(name))) return;
  event.preventDefault();
  event.returnValue = "";
});
document.addEventListener("keydown", (event) => {
  if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "s")
    return;
  event.preventDefault();
  runAction(saveCurrent);
});
syncButtons();
load().catch((error) => setStatus(error.message));
