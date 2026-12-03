import { localizeMarkup, translate } from "./locale.js";

export function setupShredEgg() {
  const trigger = document.querySelector("[data-shred-trigger]");
  if (!trigger) return;
  let clicks = 0;
  let startedAt = 0;
  trigger.addEventListener("click", () => {
    const now = performance.now();
    if (!clicks || now - startedAt > 1800) {
      startedAt = now;
      clicks = 0;
    }
    if (++clicks < 4) return;
    clicks = 0;
    shredPage(trigger);
  });
}

function capturePage() {
  const { clientWidth, clientHeight } = document.documentElement;
  const parts = [
    ...document.querySelectorAll(
      "body > :is(.header, main, footer, .back-top, .accessibility-launcher)",
    ),
  ].filter((element) => element.getClientRects().length);
  const snapshot = document.createElement("div");
  snapshot.className = "shred-page-snapshot";
  snapshot.inert = true;
  snapshot.style.width = `${clientWidth}px`;
  snapshot.style.height = `${clientHeight}px`;
  snapshot.style.background = getComputedStyle(document.body).background;

  const layers = parts.map((element) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    const copy = element.cloneNode(true);
    copy.removeAttribute("id");
    copy.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
    copy.querySelectorAll("img").forEach((img) => {
      img.loading = "eager";
    });
    copy.style.setProperty("position", "absolute", "important");
    copy.style.inset = `${top}px auto auto ${left}px`;
    copy.style.width = `${width}px`;
    copy.style.height = `${height}px`;
    copy.style.margin = "0";
    snapshot.append(copy);
    return { element, left, top };
  });
  return { snapshot, layers, width: clientWidth, height: clientHeight };
}

function pullPageIntoPaper(layers, paper, scale) {
  const sheet = paper.getBoundingClientRect();
  return layers.map(({ element, left, top }) => {
    // Map each visible layer onto the same undistorted sheet.
    const x = sheet.left + left * (scale - 1);
    const y = sheet.top + top * (scale - 1);
    return element.animate(
      [
        { offset: 0, transform: "none", opacity: 1 },
        { offset: 0.88, opacity: 1 },
        {
          offset: 1,
          transform: `translate(${x}px, ${y}px) scale(${scale})`,
          opacity: 0,
        },
      ],
      {
        duration: 680,
        easing: "cubic-bezier(.68,.06,.35,1)",
        fill: "forwards",
      },
    );
  });
}

function shredPage(trigger) {
  if (document.querySelector(".page-shredder")) return;
  const page = capturePage();
  const dialog = document.createElement("dialog");
  dialog.className = "page-shredder";
  dialog.setAttribute("aria-label", translate("シュレッダー"));
  dialog.setAttribute("closedby", "any");
  const strips = Array.from({ length: 16 }, (_, index) => {
    const drift = ((index * 5) % 7) - 3;
    const turn = ((index * 7) % 11) - 5;
    return `<div class="shred-strip" style="--strip-delay:${index * 9}ms;--strip-drift:${drift}px;--strip-angle:${turn}deg"></div>`;
  }).join("");
  dialog.innerHTML = localizeMarkup(`
    <div class="shred-stage" aria-hidden="true">
      <div class="shred-paper-feed">
        <div class="shred-paper"></div>
      </div>
      <div class="shred-machine">
        <span class="shred-slot"></span><span class="shred-light"></span>
      </div>
      <div class="shred-bin"><div class="shred-strips">${strips}</div></div>
    </div>
    <div class="shred-controls">
      <p role="status">裁断中…</p>
      <form method="dialog"><button type="submit" autofocus>404に戻る</button></form>
    </div>`);

  let intake = [];

  function finish() {
    dialog.dataset.cut = "done";
    dialog.querySelector("[role=status]").textContent = translate("裁断完了");
  }

  dialog.addEventListener("close", () => {
    intake.forEach((animation) => animation.cancel());
    document.body.classList.remove("shredding-page");
    dialog.remove();
    trigger.focus({ preventScroll: true });
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "Escape") event.stopPropagation();
  });
  dialog
    .querySelector(".shred-strips > :last-child")
    .addEventListener("animationend", finish, { once: true });
  document.body.append(dialog);
  const reduced =
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.matches(
      '[data-reduce-motion], [data-a11y-motion], [data-motion="none"]',
    );
  dialog.dataset.feedingPage = "";
  dialog.showModal();
  const stage = dialog.querySelector(".shred-stage");
  const paper = stage.querySelector(".shred-paper");
  const available = paper.getBoundingClientRect();
  const scale = Math.min(
    available.width / page.width,
    available.height / page.height,
  );
  stage.style.setProperty("--sheet-width", `${page.width * scale}px`);
  stage.style.setProperty("--sheet-height", `${page.height * scale}px`);
  stage.style.setProperty("--sheet-scale", String(scale));
  paper.append(page.snapshot);
  const stripsContainer = stage.querySelector(".shred-strips");
  for (const strip of stripsContainer.children) {
    const slice = page.snapshot.cloneNode(true);
    slice.style.left = `-${strip.offsetLeft}px`;
    strip.append(slice);
  }
  if (reduced) {
    dialog.dataset.static = "";
    delete dialog.dataset.feedingPage;
    finish();
  }
  if (!reduced) {
    document.body.classList.add("shredding-page");
    intake = pullPageIntoPaper(page.layers, paper, scale);
    Promise.allSettled(intake.map((animation) => animation.finished)).then(
      () => {
        if (dialog.open) delete dialog.dataset.feedingPage;
      },
    );
  }
}
