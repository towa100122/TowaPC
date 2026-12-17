import { escapeHtml, safeHttpUrl, safeImageSource, site } from "./site-data.js";
import { shareLinks, icon, textWithBreaks } from "./ui.js";
import { localizeMarkup } from "./locale.js";

let previousFocus;
let inertElements = [];

const focusableSelector = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

function setBackgroundInert(backdrop) {
  inertElements = [...document.body.children].filter(
    (element) =>
      element !== backdrop &&
      !element.inert &&
      !["SCRIPT", "STYLE"].includes(element.tagName),
  );
  inertElements.forEach((element) => (element.inert = true));
}

function clearBackgroundInert() {
  inertElements.forEach((element) => (element.inert = false));
  inertElements = [];
}

function trapFocus(event, dialog) {
  if (event.key !== "Tab") return;
  const focusable = [...dialog.querySelectorAll(focusableSelector)].filter(
    (element) => !element.hidden && element.getClientRects().length,
  );
  if (!focusable.length) {
    event.preventDefault();
    return;
  }
  const first = focusable[0];
  const last = focusable.at(-1);
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function destination(value) {
  const first = String(value || "")
    .replace(/\\n/g, "\n")
    .split(/;;|\r?\n/)[0];
  const separator = first.indexOf("|");
  if (separator < 1) return null;
  const label = first.slice(0, separator).trim();
  const url = safeHttpUrl(first.slice(separator + 1).trim());
  return label && url ? { label, url } : null;
}

function closeDialog() {
  document.querySelector(".project-dialog-backdrop")?.remove();
  clearBackgroundInert();
  document.body.classList.remove("dialog-open");
  previousFocus?.focus();
  previousFocus = null;
}

function openDialog(project, trigger) {
  if (location.hostname === "towapc.com")
    window.trackTowaProductView?.(project.id);
  closeDialog();
  previousFocus = trigger;
  const imageSource = safeImageSource(project.image);
  const action = destination(project.links);
  const backdrop = document.createElement("div");
  backdrop.className = "project-dialog-backdrop";
  backdrop.innerHTML =
    localizeMarkup(`<section class="project-dialog" role="dialog" aria-modal="true" aria-labelledby="project-dialog-title"${project.language === "ja" ? ' lang="ja"' : ""}>
    <button class="project-dialog-close popup-close" type="button" aria-label="閉じる" data-project-dialog-close>${icon("close")}</button>
    ${imageSource ? `<img src="${escapeHtml(imageSource)}" alt="${escapeHtml(project.name)}" class="project-dialog-image">` : ""}
    <div class="project-dialog-copy">
      <h2 id="project-dialog-title">${escapeHtml(project.name)}</h2>
      <p>${textWithBreaks(project.description || "")}</p>
      ${shareLinks(project.name, (document.documentElement.lang === "en" ? "/en" : "") + "/products/?product=" + encodeURIComponent(project.id))}
      ${action ? `<a class="project-dialog-move" href="${escapeHtml(action.url)}" target="_blank" rel="noopener">${escapeHtml(action.label)} ${icon("external")}</a>` : '<span class="project-dialog-move is-disabled">リンク準備中</span>'}
    </div>
  </section>`);
  document.body.append(backdrop);
  setBackgroundInert(backdrop);
  document.body.classList.add("dialog-open");
  if (navigator.share)
    backdrop.querySelector("[data-share-native]").hidden = false;
  const dialog = backdrop.querySelector(".project-dialog");
  backdrop.querySelector("[data-project-dialog-close]").focus();
  backdrop.addEventListener("keydown", (event) => trapFocus(event, dialog));
  backdrop.addEventListener("click", (event) => {
    if (
      event.target === backdrop ||
      event.target.closest("[data-project-dialog-close]")
    )
      closeDialog();
  });
}

export function setupProjectDialogs() {
  document.querySelectorAll("[data-project-id]").forEach((trigger) => {
    trigger.addEventListener("click", () => {
      const project = site.products.find(
        (item) => item.id === trigger.dataset.projectId,
      );
      if (project) openDialog(project, trigger);
    });
  });
  document.querySelectorAll("[data-project-card]").forEach((card) => {
    card.addEventListener("click", (event) => {
      if (event.target.closest("a,button,.project-move")) return;
      const project = site.products.find(
        (item) => item.id === card.dataset.projectCard,
      );
      if (project) openDialog(project, card);
    });
  });
}

export function handleProjectDialogEscape(event) {
  if (
    event.key !== "Escape" ||
    !document.querySelector(".project-dialog-backdrop")
  )
    return false;
  closeDialog();
  return true;
}
