import { renderArticleBody } from "./legal-markdown.js";

export function setupWriting(input, wrapper) {
  const tools = document.createElement("div");
  tools.className = "writing-tools";
  tools.innerHTML = `<button type="button" data-action="heading">見出し</button>
 <button type="button" data-action="list">箇条書き</button>
 <button type="button" data-action="link">リンク</button>
 <button type="button" data-action="preview" aria-pressed="false">プレビュー</button>
 <small></small>`;
  const pane = document.createElement("div");
  pane.className = "writing-pane";
  const preview = document.createElement("div");
  preview.className = "article-preview";
  preview.hidden = true;
  preview.setAttribute("aria-label", "本文プレビュー");
  input.before(tools, pane);
  pane.append(input, preview);
  const refresh = () => {
    tools.querySelector("small").textContent =
      Array.from(input.value).length + "文字";
    if (!preview.hidden) preview.innerHTML = renderArticleBody(input.value);
  };
  input.addEventListener("input", refresh);
  refresh();
  tools.addEventListener("click", (event) => {
    const action = event.target.dataset.action;
    if (!action) return;
    if (action === "preview") {
      preview.hidden = !preview.hidden;
      event.target.setAttribute("aria-pressed", String(!preview.hidden));
      refresh();
      return;
    }
    let start = input.selectionStart,
      end = input.selectionEnd;
    const source = input.value;
    let text = source.slice(start, end);
    let replacement;
    if (action === "link") {
      const url = prompt(
        "リンク先のURL（https:// または http://）",
        "https://",
      );
      if (!url) return;
      if (
        !/^https?:\/\//i.test(url) ||
        !URL.canParse(url) ||
        /[\s)]/.test(url) ||
        /[\]\r\n]/.test(text)
      ) {
        alert("URLとリンクにする文字を確認してください。");
        return;
      }
      replacement = "[" + (text || "リンク名") + "](" + url + ")";
    } else {
      if (!text) {
        start = source.lastIndexOf("\n", start - 1) + 1;
        const next = source.indexOf("\n", end);
        end = next < 0 ? source.length : next;
        text = source.slice(start, end);
      }
      const lines = text
        .trim()
        .split(/\r?\n/)
        .map((line) => line.replace(/^(### |- )/, ""));
      const block =
        action === "heading"
          ? "### " + (lines.join(" ") || "見出し")
          : lines.map((line) => "- " + (line || "項目")).join("\n");
      const before = source.slice(0, start),
        after = source.slice(end);
      const lead = before
        ? before.endsWith("\n\n")
          ? ""
          : before.endsWith("\n")
            ? "\n"
            : "\n\n"
        : "";
      const tail = after.startsWith("\n\n")
        ? ""
        : after.startsWith("\n")
          ? "\n"
          : "\n\n";
      replacement = lead + block + tail;
    }
    input.focus();
    input.setRangeText(replacement, start, end, "end");
    if (!text) {
      const placeholder = { heading: "見出し", list: "項目", link: "リンク名" }[
        action
      ];
      const at = start + replacement.indexOf(placeholder);
      input.setSelectionRange(at, at + placeholder.length);
    }
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
