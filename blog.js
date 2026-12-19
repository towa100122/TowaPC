const en = document.documentElement.lang === "en";
const storageKey = (path) => "towapc-blog-saved:" + path;
function isSaved(path) {
  try {
    return localStorage.getItem(storageKey(path)) === "1";
  } catch {
    return false;
  }
}

function saveButton(path, title, refresh) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "blog-save";
  button.innerHTML =
    '<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3h12v18l-6-4-6 4Z" stroke-linejoin="round"/></svg><span>あとで読む</span>';
  button.setAttribute(
    "aria-label",
    en ? "Read later: " + title : "あとで読む「" + title + "」",
  );
  function sync() {
    const saved = isSaved(path);
    button.setAttribute("aria-pressed", String(saved));
    button.querySelector("span").textContent = saved
      ? en
        ? "Saved"
        : "保存済み"
      : en
        ? "Read later"
        : "あとで読む";
    button.title = saved
      ? en
        ? "Remove bookmark"
        : "保存を解除"
      : en
        ? "Save in this browser"
        : "このブラウザに保存";
  }
  button.addEventListener("click", () => {
    try {
      if (isSaved(path)) localStorage.removeItem(storageKey(path));
      else localStorage.setItem(storageKey(path), "1");
    } catch {
      button.querySelector("span").textContent = en
        ? "Could not save"
        : "保存できません";
      return;
    }
    sync();
    refresh?.();
  });
  window.addEventListener("pageshow", sync);
  window.addEventListener("storage", sync);
  sync();
  return button;
}

function setupReading() {
  const body = document.querySelector(".news-article-body");
  if (!body) return;
  const path = new URL(document.querySelector('link[rel="canonical"]').href)
    .pathname;
  const tools = document.createElement("div");
  tools.className = "reading-tools";
  const save = saveButton(
    path,
    document.querySelector(".detail-copy h2").textContent,
  );
  tools.append(save);
  const headings = [...body.querySelectorAll("h3")];
  if (headings.length > 1) {
    const toc = document.createElement("details");
    toc.innerHTML = en
      ? "<summary>Contents</summary><ol></ol>"
      : "<summary>目次</summary><ol></ol>";
    for (const [i, h] of headings.entries()) {
      h.id = "section-" + (i + 1);
      const li = document.createElement("li");
      const link = document.createElement("a");
      link.href = "#" + h.id;
      link.textContent = h.textContent;
      li.append(link);
      toc.querySelector("ol").append(li);
    }
    tools.append(toc);
  }
  body.before(tools);
  const positionKey = "towapc-blog-reading:" + path;
  const blocks = [...body.children];
  let remembered;
  try {
    remembered = localStorage.getItem(positionKey);
  } catch {}
  const resume = document.createElement("button");
  resume.type = "button";
  resume.textContent = en ? "Resume reading" : "続きから読む";
  resume.hidden = !remembered || !blocks[Number(remembered)];
  resume.addEventListener("click", () => {
    blocks[Number(remembered)].scrollIntoView({ block: "start" });
    resume.hidden = true;
  });
  tools.append(resume);
  const progress = document.createElement("div");
  progress.className = "blog-progress";
  progress.setAttribute("aria-hidden", "true");
  document.body.append(progress);
  function update(savePosition) {
    const rect = body.getBoundingClientRect();
    const top = Math.min(
      100,
      document.querySelector(".header").getBoundingClientRect().bottom,
    );
    const offset = Math.max(
      0,
      Math.min(1, (innerHeight - rect.top) / rect.height),
    );
    progress.style.transform = "scaleX(" + offset + ")";
    if (!savePosition || rect.top > top + 24) return;
    const current = blocks.findIndex(
      (block) => block.getBoundingClientRect().bottom > top + 10,
    );
    try {
      if (rect.bottom <= innerHeight) {
        localStorage.removeItem(positionKey);
        resume.hidden = true;
      } else if (current >= 0)
        localStorage.setItem(positionKey, String(current));
    } catch {}
  }
  update(false);
  window.addEventListener("scroll", () => update(true), { passive: true });
  window.addEventListener("resize", () => update(false));
  if (location.hash.startsWith("#section-"))
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
const filters = document.querySelector(".blog-filters");
const params = new URLSearchParams(location.search);
const normalize = (value) => value.normalize("NFKC").toLowerCase().trim();

if (filters) {
  const query = document.querySelector("[data-blog-search]");
  const author = filters.querySelector("select[data-author]");
  const tags = [...filters.querySelectorAll("[data-pick]")];
  const reset = document.querySelector("[data-reset]");
  const count = document.querySelector("[data-count]");
  const posts = [...document.querySelectorAll(".blog-entry")].map((card) => ({
    card,
    tags: JSON.parse(card.dataset.tags),
    text: normalize(card.textContent + " " + card.dataset.body),
    href: card.getAttribute("href"),
  }));
  const savedOnly = document.createElement("button");
  savedOnly.type = "button";
  savedOnly.className = "saved-only";
  savedOnly.textContent = en ? "Read later" : "あとで読む";
  savedOnly.setAttribute("aria-pressed", String(params.get("saved") === "1"));
  count.before(savedOnly);
  savedOnly.addEventListener("click", () => {
    savedOnly.setAttribute(
      "aria-pressed",
      String(savedOnly.getAttribute("aria-pressed") !== "true"),
    );
    render();
  });
  for (const post of posts) {
    const wrapper = document.createElement("div");
    wrapper.className = "blog-item";
    post.card.before(wrapper);
    wrapper.append(
      post.card,
      saveButton(post.href, post.card.querySelector("h2").textContent, () => {
        render();
        if (wrapper.hidden) savedOnly.focus();
      }),
    );
  }
  window.addEventListener("storage", render);
  window.addEventListener("pageshow", render);
  let tag =
    tags.find((button) => button.dataset.pick === params.get("tag"))?.dataset
      .pick || "";
  query.value = params.get("q") || "";
  if (
    [...author.options].some((option) => option.value === params.get("author"))
  )
    author.value = params.get("author");

  function render() {
    const saved = savedOnly.getAttribute("aria-pressed") === "true";
    const words = normalize(query.value).split(/\s+/).filter(Boolean);
    const url = new URL(location.href);
    for (const [key, value] of Object.entries({
      saved: saved ? "1" : "",
      q: query.value.trim(),
      author: author.value,
      tag,
    })) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    if (url.href !== location.href)
      history.replaceState(history.state, "", url);
    for (const chip of tags)
      chip.setAttribute("aria-pressed", String(chip.dataset.pick === tag));
    let matches = 0;
    for (const post of posts) {
      const show =
        (!saved || isSaved(post.href)) &&
        (!author.value || post.card.dataset.author === author.value) &&
        (!tag || post.tags.includes(tag)) &&
        words.every((word) => post.text.includes(word));
      post.card.parentElement.hidden = !show;
      post.card.href = post.href + url.search;
      if (show) matches++;
    }
    count.textContent = matches
      ? en
        ? matches + (matches === 1 ? " article" : " articles")
        : matches + "件の記事"
      : en
        ? "No matching articles."
        : "条件に合う記事がありません。";
    reset.hidden = !saved && !tag && !author.value && !words.length;
  }
  filters.addEventListener("click", (event) => {
    const chip = event.target.closest("[data-pick]");
    if (!chip) return;
    tag = chip.dataset.pick;
    render();
  });
  author.addEventListener("change", render);
  query.addEventListener("input", render);
  reset.addEventListener("click", () => {
    savedOnly.setAttribute("aria-pressed", "false");
    tag = "";
    author.value = "";
    query.value = "";
    render();
    query.focus();
  });
  render();
  const active = filters.querySelector('[aria-pressed="true"]');
  if (tag) active.scrollIntoView({ block: "nearest", inline: "nearest" });
} else {
  setupReading();
  const back = document.querySelector(".blog-reading .back-link");
  if (back)
    for (const key of ["author", "tag", "q", "saved"]) {
      if (!params.get(key)) continue;
      const url = new URL(back.href);
      url.searchParams.set(key, params.get(key));
      back.href = url.href;
    }
}
