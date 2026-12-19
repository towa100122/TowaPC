const filters = document.querySelector(".demo-filters");
filters?.addEventListener("click", (event) => {
  const selected = event.target.closest("[data-pick]");
  if (!selected) return;
  for (const chip of filters.querySelectorAll("[data-pick]"))
    chip.setAttribute("aria-pressed", String(chip === selected));
  filters.dispatchEvent(new Event("change"));
});
filters?.addEventListener("change", () => {
  const author = filters.querySelector("[data-author]").value;
  const tag = filters.querySelector("[aria-pressed=true]").dataset.pick;
  const cards = document.querySelectorAll("[data-act] .blog-entry");
  for (const card of cards)
    card.hidden = !!(
      (author && author !== card.dataset.author) ||
      (tag && !JSON.parse(card.dataset.tags).includes(tag))
    );
  document.querySelector("[data-act] [role=status]").hidden = [...cards].some(
    (card) => !card.hidden,
  );
});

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

if (filters) {
  const author = new URLSearchParams(location.search).get("author");
  const select = filters.querySelector("select[data-author]");
  if (author && [...select.options].some((option) => option.value === author)) {
    select.value = author;
    filters.dispatchEvent(new Event("change"));
  }
}
