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

function pullPageIntoPaper(paper) {
  const sheet = paper.getBoundingClientRect();
  const { clientWidth, clientHeight } = document.documentElement;
  const scaleX = sheet.width / clientWidth;
  const scaleY = sheet.height / clientHeight;

  return [
    ...document.querySelectorAll(
      "body > :is(.header, main, footer, .back-top, .accessibility-launcher)",
    ),
  ].map((element) => {
    const { left, top } = element.getBoundingClientRect();
    // Map every element to the same scaled copy of the viewport.
    const x = sheet.left + left * (scaleX - 1);
    const y = sheet.top + top * (scaleY - 1);
    return element.animate(
      [
        { offset: 0, transform: "none", opacity: 1 },
        { offset: 0.88, opacity: 1 },
        {
          offset: 1,
          transform: `translate(${x}px, ${y}px) scale(${scaleX}, ${scaleY})`,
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
  const dialog = document.createElement("dialog");
  dialog.className = "page-shredder";
  dialog.setAttribute("aria-label", "シュレッダー");
  dialog.setAttribute("closedby", "any");
  const strips = Array.from({ length: 16 }, (_, index) => {
    const drift = ((index * 5) % 7) - 3;
    const turn = ((index * 7) % 11) - 5;
    return `<span style="--strip-delay:${index * 9}ms;--strip-drift:${drift}px;--strip-angle:${turn}deg"></span>`;
  }).join("");
  dialog.innerHTML = `
    <div class="shred-stage" aria-hidden="true">
      <div class="shred-paper-feed">
        <div class="shred-paper">
          <strong>404</strong><span>Not found</span>
        </div>
      </div>
      <div class="shred-machine">
        <span class="shred-slot"></span><span class="shred-light"></span>
      </div>
      <div class="shred-bin"><div class="shred-strips">${strips}</div></div>
    </div>
    <div class="shred-controls">
      <p role="status">裁断中…</p>
      <form method="dialog"><button type="submit" autofocus>404に戻る</button></form>
    </div>`;

  let intake = [];

  function finish() {
    dialog.dataset.cut = "done";
    dialog.querySelector("[role=status]").textContent = "裁断完了";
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
  if (reduced) {
    dialog.dataset.static = "";
    finish();
  } else {
    dialog.dataset.feedingPage = "";
  }
  dialog.showModal();
  if (!reduced) {
    document.body.classList.add("shredding-page");
    intake = pullPageIntoPaper(dialog.querySelector(".shred-paper"));
    Promise.allSettled(intake.map((animation) => animation.finished)).then(
      () => {
        if (dialog.open) delete dialog.dataset.feedingPage;
      },
    );
  }
}
