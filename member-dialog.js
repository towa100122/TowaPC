import { escapeHtml, safeHttpUrl, safeImageSource, site } from "./site-data.js";
import { icon, textWithBreaks } from "./ui.js";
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

function closeDialog() {
  document.querySelector(".member-dialog-backdrop")?.remove();
  clearBackgroundInert();
  document.body.classList.remove("dialog-open");
  previousFocus?.focus();
  previousFocus = null;
}

function openDialog(item, trigger, kind) {
  closeDialog();
  previousFocus = trigger;
  const imageSource = safeImageSource(item.image);
  const url = safeHttpUrl(item.url);
  const label = kind === "partner" ? "Webサイト" : "プロフィール";
  const backdrop = document.createElement("div");
  backdrop.className = "member-dialog-backdrop";
  backdrop.innerHTML =
    localizeMarkup(`<section class="member-dialog ${kind}-dialog" role="dialog" aria-modal="true" aria-labelledby="member-dialog-title"${item.language === "ja" ? ' lang="ja"' : ""}>
    <button class="member-dialog-close popup-close" type="button" aria-label="閉じる" data-member-dialog-close>${icon("close")}</button>
    ${imageSource ? `<img src="${escapeHtml(imageSource)}" alt="${escapeHtml(item.name)}" class="member-dialog-image">` : ""}
    <div class="member-dialog-copy">
      <div class="directory-heading">
        <h2 id="member-dialog-title">${escapeHtml(item.name)}</h2>
        ${item.role ? `<span class="directory-role">${escapeHtml(item.role)}</span>` : ""}
      </div>
      <p>${textWithBreaks(item.description || "")}</p>
      ${url ? `<a class="cta dialog-link" href="${escapeHtml(url)}" target="_blank" rel="noopener">${label} ${icon("right")}</a>` : ""}
    </div>
  </section>`);
  document.body.append(backdrop);
  setBackgroundInert(backdrop);
  document.body.classList.add("dialog-open");
  const dialog = backdrop.querySelector(".member-dialog");
  backdrop.querySelector("[data-member-dialog-close]").focus();
  backdrop.addEventListener("keydown", (event) => trapFocus(event, dialog));
  backdrop.addEventListener("click", (event) => {
    if (
      event.target === backdrop ||
      event.target.closest("[data-member-dialog-close]")
    ) {
      closeDialog();
    }
  });
}

function classifyPartnerCard(card) {
  const image = card.querySelector(".company-logo");
  if (!image) return;
  const classify = () => {
    const ratio = image.naturalWidth / image.naturalHeight;
    card.classList.toggle("is-square", ratio >= 0.88 && ratio <= 1.12);
    card.classList.toggle("is-wide", ratio < 0.88 || ratio > 1.12);
  };
  if (image.complete) classify();
  else image.addEventListener("load", classify, { once: true });
}

export function setupMemberDialogs() {
  document.querySelectorAll("[data-member-index]").forEach((card) => {
    card.addEventListener("click", () => {
      const member = site.members[Number(card.dataset.memberIndex)];
      if (member) openDialog(member, card, "member");
    });
  });
  document.querySelectorAll("[data-partner-index]").forEach((card) => {
    classifyPartnerCard(card);
    card.addEventListener("click", () => {
      const partner = site.partners[Number(card.dataset.partnerIndex)];
      if (partner) openDialog(partner, card, "partner");
    });
  });
}

export function handleMemberDialogEscape(event) {
  if (
    event.key !== "Escape" ||
    !document.querySelector(".member-dialog-backdrop")
  ) {
    return false;
  }
  closeDialog();
  return true;
}
