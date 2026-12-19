const filters = document.querySelector(".demo-filters");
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
  let tag =
    tags.find((button) => button.dataset.pick === params.get("tag"))?.dataset
      .pick || "";
  query.value = params.get("q") || "";
  if (
    [...author.options].some((option) => option.value === params.get("author"))
  )
    author.value = params.get("author");

  function render() {
    const words = normalize(query.value).split(/\s+/).filter(Boolean);
    const url = new URL(location.href);
    for (const [key, value] of Object.entries({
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
        (!author.value || post.card.dataset.author === author.value) &&
        (!tag || post.tags.includes(tag)) &&
        words.every((word) => post.text.includes(word));
      post.card.hidden = !show;
      post.card.href = post.href + url.search;
      if (show) matches++;
    }
    count.textContent = matches
      ? matches + "件の記事"
      : "条件に合う記事がありません。";
    reset.hidden = !tag && !author.value && !words.length;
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
  const back = document.querySelector(".blog-reading .back-link");
  if (back)
    for (const key of ["author", "tag", "q"]) {
      if (!params.get(key)) continue;
      const url = new URL(back.href);
      url.searchParams.set(key, params.get(key));
      back.href = url.href;
    }
}
const footer = document.querySelector("[data-footer-links]");
function setBlogLink() {
  const link = footer.querySelector('a[href="/act/"]');
  if (link) {
    link.href = "/test/blog/";
    link.textContent = "Blog";
  }
}
setBlogLink();
new MutationObserver(setBlogLink).observe(footer, { childList: true });
