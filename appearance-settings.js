import { escapeHtml } from "./site-data.js";
import { icon } from "./ui.js";
import { currentLanguage, translate } from "./locale.js";

const STORAGE_KEY = "towapc-appearance-v1";
const TEMP_THEME_KEY = "towapc-temporary-theme";

const defaults = {
  kasane: false,
  accessibilityMenu: false,
  secretUnlocked: false,
  reduceMotion: false,
  underlineLinks: false,
  theme: "light",
  themePinned: false,
  motion: "standard",
  accent: "standard",
  customColor: "#ffff99",
  surface: "standard",
  corners: "soft",
  density: "comfortable",
  glass: true,
  animationMode: false,
  newYearCountdown: false,
  duration: 360,
  stagger: 42,
  travel: 42,
  blur: 8,
  startScale: 965,
  uiScale: 100,
  headerTransparency: 42,
  headerBlur: 14,
  headerMotion: "none",
};

const choices = {
  theme: ["light", "dark"],
  motion: ["standard", "smooth", "snappy", "none", "custom"],
  accent: ["standard", "lavender", "mint", "peach", "custom"],
  surface: [
    "standard",
    "material",
    "fluent",
    "paper",
    "shadowless",
    "monochrome",
  ],
  corners: ["soft", "round", "precise"],
  density: ["comfortable", "compact"],
};

const ranges = {
  duration: [200, 1200],
  stagger: [0, 120],
  travel: [0, 90],
  blur: [0, 18],
  startScale: [880, 1000],
  uiScale: [90, 110],
  headerTransparency: [0, 80],
  headerBlur: [0, 30],
};

const motionPresets = {
  standard: {
    duration: 360,
    stagger: 42,
    travel: 42,
    blur: 8,
    startScale: 965,
  },
  smooth: { duration: 680, stagger: 48, travel: 42, blur: 8, startScale: 965 },
  snappy: { duration: 360, stagger: 0, travel: 0, blur: 0, startScale: 1000 },
  none: { duration: 200, stagger: 0, travel: 0, blur: 0, startScale: 1000 },
};

function normalizeSettings(source, base = defaults) {
  const settings = { ...base };
  if (!source || typeof source !== "object" || Array.isArray(source))
    return settings;

  Object.entries(choices).forEach(([key, allowedValues]) => {
    if (allowedValues.includes(source[key])) settings[key] = source[key];
  });
  if (source.surface === "liquid") settings.surface = "fluent";
  for (const key of [
    "glass",
    "themePinned",
    "animationMode",
    "newYearCountdown",
    "reduceMotion",
    "underlineLinks",
    "kasane",
    "accessibilityMenu",
    "secretUnlocked",
  ]) {
    if (typeof source[key] === "boolean") settings[key] = source[key];
  }
  Object.entries(ranges).forEach(([key, [minimum, maximum]]) => {
    const value = Number(source[key]);
    if (Number.isFinite(value)) {
      settings[key] = Math.min(maximum, Math.max(minimum, value));
    }
  });
  if (/^#[0-9a-f]{6}$/i.test(source.customColor || "")) {
    settings.customColor = source.customColor;
  }
  if (["standard", "snappy"].includes(settings.motion))
    Object.assign(settings, motionPresets[settings.motion]);
  return settings;
}

function loadSettings() {
  try {
    return normalizeSettings(
      JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"),
    );
  } catch {
    return { ...defaults };
  }
}

export let appearanceSettings = loadSettings();
let temporaryTheme = null;
try {
  const storedTemporaryTheme = sessionStorage.getItem(TEMP_THEME_KEY);
  if (["light", "dark"].includes(storedTemporaryTheme))
    temporaryTheme = storedTemporaryTheme;
} catch {}

function clearTemporaryTheme() {
  temporaryTheme = null;
  try {
    sessionStorage.removeItem(TEMP_THEME_KEY);
  } catch {}
}

function saveSettings() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appearanceSettings));
  } catch {}
}

function resolvedTheme() {
  if (appearanceSettings.themePinned) return appearanceSettings.theme;
  if (temporaryTheme) return temporaryTheme;
  return matchMedia("(prefers-color-scheme:dark)").matches ? "dark" : "light";
}

let customPaletteStyle;
let customPaletteRequest;
const customPalettes = new Map();

function applyCustomPalette() {
  const { surface, accent, customColor } = appearanceSettings;
  if (accent !== "custom" || !["material", "fluent"].includes(surface)) {
    customPaletteRequest = undefined;
    customPaletteStyle?.remove();
    return;
  }
  const key = `${surface}:${customColor}`;
  if (customPaletteRequest === key) return;
  customPaletteRequest = key;
  const usePalette = (css) => {
    if (customPaletteRequest !== key) return;
    customPaletteStyle ??= document.createElement("style");
    customPaletteStyle.textContent = css;
    if (!customPaletteStyle.isConnected)
      document.head.append(customPaletteStyle);
  };
  if (customPalettes.has(key)) {
    usePalette(customPalettes.get(key));
    return;
  }
  import("/assets/theme-palettes.js")
    .then(({ themePalette }) => {
      const css = ["light", "dark"]
        .map((mode) => {
          const properties = themePalette(
            surface,
            customColor,
            mode === "dark",
          );
          const declarations = Object.entries(properties)
            .map(([name, value]) => `${name}:${value};`)
            .join("");
          return `:root[data-surface="${surface}"][data-accent="custom"][data-theme="${mode}"]{${declarations}}`;
        })
        .join("");
      customPalettes.set(key, css);
      usePalette(css);
    })
    .catch(() => {
      if (customPaletteRequest === key) {
        customPaletteRequest = undefined;
        customPaletteStyle?.remove();
      }
    });
}

export function applyAppearance() {
  const root = document.documentElement;
  root.toggleAttribute(
    "data-accessibility-menu",
    appearanceSettings.accessibilityMenu,
  );
  root.toggleAttribute("data-kasane", appearanceSettings.kasane);
  root.toggleAttribute("data-reduce-motion", appearanceSettings.reduceMotion);
  root.toggleAttribute(
    "data-underline-links",
    appearanceSettings.underlineLinks,
  );
  const theme = resolvedTheme();
  root.dataset.theme = theme;
  root.style.backgroundColor = theme === "dark" ? "#10120f" : "#f5f5f2";
  root.style.color = theme === "dark" ? "#f1f3ed" : "#242822";
  root.style.colorScheme = theme;
  root.dataset.themePinned = appearanceSettings.themePinned ? "on" : "off";
  root.dataset.motion = appearanceSettings.motion;
  root.dataset.accent = appearanceSettings.accent;
  root.dataset.surface = appearanceSettings.surface;
  root.dataset.corners = appearanceSettings.corners;
  root.dataset.density = appearanceSettings.density;
  root.dataset.glass = appearanceSettings.glass ? "on" : "off";
  root.dataset.headerMotion = "none";
  root.style.setProperty("--custom-accent", appearanceSettings.customColor);
  root.style.setProperty(
    "--header-opacity",
    `${100 - appearanceSettings.headerTransparency}%`,
  );
  root.style.setProperty("--header-blur", `${appearanceSettings.headerBlur}px`);
  root.style.setProperty(
    "--reveal-duration",
    `${appearanceSettings.duration}ms`,
  );
  root.style.setProperty("--reveal-travel", `${appearanceSettings.travel}px`);
  root.style.setProperty("--reveal-blur", `${appearanceSettings.blur}px`);
  root.style.setProperty(
    "--reveal-start-scale",
    String(appearanceSettings.startScale / 1000),
  );
  const uiScale = appearanceSettings.uiScale / 100;
  root.style.setProperty("--ui-scale", String(uiScale));
  root.style.setProperty("--body-font-size", `${14 * uiScale}px`);
  root.style.setProperty("--content-width", `${1100 * uiScale}px`);
  applyCustomPalette();
  document.body?.classList.toggle(
    "animation-mode",
    appearanceSettings.animationMode,
  );
  syncCountdown();
}

function showStatus(message) {
  document.querySelector(".egg-status")?.remove();
  const status = document.createElement("div");
  status.className = "egg-status";
  status.setAttribute("role", "status");
  status.textContent = translate(message);
  document.body.append(status);
  setTimeout(() => status.remove(), 2600);
}

function animationSweep() {
  const sweep = document.createElement("div");
  sweep.className = "animation-sweep";
  sweep.setAttribute("aria-hidden", "true");
  document.body.append(sweep);
  setTimeout(() => sweep.remove(), 1400);
}

function pageHero() {
  return `<section class="page-hero appearance-hero">
    <div class="wrap">
      <div class="breadcrumbs"><a href="/">Home</a> / Appearance Lab</div>
      <h1><button class="appearance-title" type="button" data-secret-trigger aria-expanded="false" aria-controls="appearance-secret">Appearance Lab</button></h1>
      <p>サイトの見た目や動きを調整する</p>
    </div>
  </section>`;
}

function settingChoices(key, label, options, descriptionId) {
  const preview = ["theme", "surface", "corners", "density"].includes(key);
  const buttons = options
    .map(
      ([value, title]) =>
        `<button type="button" data-setting="${key}" data-value="${value}" aria-pressed="${appearanceSettings[key] === value}">
          ${preview ? '<span class="setting-theme-preview" aria-hidden="true"></span>' : ""}
          <strong>${title}</strong>
        </button>`,
    )
    .join("");
  return `<div class="setting-field">
    <span class="setting-label">${label}</span>
    <div class="setting-choices" role="group" aria-label="${label}"${descriptionId ? ` aria-describedby="${descriptionId}"` : ""}>${buttons}</div>
  </div>`;
}

function settingRange(key, label, minimum, maximum, step, unit) {
  const value = appearanceSettings[key];
  const shown = key === "startScale" ? (value / 10).toFixed(1) : value;
  const hints =
    key === "duration"
      ? '<span class="range-hints"><small>速い</small><small>ゆっくり</small></span>'
      : "";
  return `<label class="setting-range">
    <span><strong>${label}</strong><output data-setting-output="${key}">${shown}${unit}</output></span>
    <input type="range" min="${minimum}" max="${maximum}" step="${step}" value="${value}" style="--range-progress:${rangeProgress(value, minimum, maximum)}" data-setting-range="${key}" aria-label="${label}">
    ${hints}
  </label>`;
}

function settingToggle(key, title, copy) {
  return `<button class="setting-toggle" type="button" role="switch" aria-checked="${appearanceSettings[key]}" data-setting-toggle="${key}">
    <span><strong>${title}</strong><small>${copy}</small></span>
    <i aria-hidden="true"></i>
  </button>`;
}

function colorPicker() {
  return `<label class="color-picker${appearanceSettings.accent === "custom" ? " active" : ""}">
    <input type="color" value="${escapeHtml(appearanceSettings.customColor)}" data-custom-color aria-label="自由な差し色">
    <span aria-hidden="true" style="--picked-color:${escapeHtml(appearanceSettings.customColor)}"></span>
    <strong>カラーパレット</strong>
  </label>`;
}

function motionSettings() {
  const options = [
    ["standard", "デフォルト"],
    ["smooth", "ゆったり"],
    ["snappy", "シンプル"],
    ["none", "静止"],
  ];
  return `<section class="settings-card floating settings-motion">
    <div class="settings-heading">
      <div><h2>Motion</h2><p>カードが現れる動きを調整</p></div>
      <button class="preview-button" type="button" data-play-preview>${icon("sparkle")}再生</button>
    </div>
    ${settingChoices("motion", "プリセット", options)}
    <div class="motion-preview" data-motion-preview>
      <span></span><strong>Preview card</strong><small>設定した動きをここで確認</small>
    </div>
    <div class="range-grid">
      ${settingRange("duration", "アニメーション速度", 200, 1200, 20, "ms")}
      ${settingRange("stagger", "カード間隔", 0, 120, 2, "ms")}
      ${settingRange("travel", "移動量", 0, 90, 2, "px")}
      ${settingRange("blur", "ぼかし", 0, 18, 1, "px")}
      ${settingRange("startScale", "開始時の大きさ", 880, 1000, 5, "%")}
    </div>
  </section>`;
}

function headerSettings() {
  return `<section class="settings-card floating settings-header">
    <div class="settings-heading">
      <div><h2>Header</h2><p>透け方とぼかしを調整</p></div>
    </div>
    <div class="range-grid">
      ${settingRange("headerTransparency", "透明度", 0, 80, 2, "%")}
      ${settingRange("headerBlur", "背景のブラー", 0, 30, 1, "px")}
    </div>
    ${settingToggle("glass", "ガラス効果", "透けとブラーを有効にする")}
  </section>`;
}

function themeSettings() {
  const themes = [
    ["light", "Light"],
    ["dark", "Dark"],
  ];
  const surfaces = [
    ["standard", "デフォルト"],
    ["material", "Material 3 Expressive"],
    ["fluent", "Fluent Design"],
    ["paper", "Paper"],
    ["shadowless", "Shadowless"],
    ["monochrome", "Monochrome"],
  ];
  const accents = [
    ["standard", "デフォルト"],
    ["lavender", "藤"],
    ["mint", "若葉"],
    ["peach", "夕焼け"],
  ];
  return `<section class="settings-card floating">
    <div class="settings-heading">
      <div><h2>Theme</h2><p>色と質感を選択</p></div>
    </div>
    ${settingToggle("themePinned", "テーマを任意で固定する", "オフなら端末の設定を優先")}
    ${settingChoices("theme", "固定する明るさ", themes)}
    ${settingChoices("surface", "デザインテーマ", surfaces, "theme-compatibility-note")}
    <p class="theme-compatibility-note" id="theme-compatibility-note">標準以外のテーマでは、コントラストが不足したり、一部の表示や操作に問題が出たりする場合があります。完全な動作は保証しません。</p>
    ${settingChoices("accent", "カラーテーマ", accents)}
    ${colorPicker()}
    ${settingToggle("kasane", "Kasane Sans（試験機能）", "日本語と英数字にKasane Sansを使用")}
  </section>`;
}

function shapeSettings() {
  const corners = [
    ["soft", "デフォルト"],
    ["round", "まるい"],
    ["precise", "かっちり"],
  ];
  const densities = [
    ["comfortable", "ゆったり"],
    ["compact", "コンパクト"],
  ];
  return `<section class="settings-card floating">
    <div class="settings-heading">
      <div><h2>Shape & Size</h2><p>形と画面の密度を調整</p></div>
    </div>
    ${settingChoices("corners", "カードの角", corners)}
    ${settingChoices("density", "余白", densities)}
    ${settingRange("uiScale", "UIの大きさ", 90, 110, 1, "%")}
  </section>`;
}

function accessibilitySettings() {
  return `<section class="settings-card floating">
    <div class="settings-heading"><div><h2>アクセシビリティ</h2></div></div>
    ${settingToggle("accessibilityMenu", "アクセシビリティメニューを表示", "各ページのボタンから表示や読み上げを調整")}
    ${settingToggle("reduceMotion", "動きを減らす", "サイトのアニメーションや画面の切り替えを抑える")}
    ${settingToggle("underlineLinks", "本文のリンクに下線を付ける", "リンクを色だけに頼らず見分けられるようにする")}
  </section>`;
}

function secretSettings() {
  return `<section class="settings-card floating secret-settings" id="appearance-secret" hidden>
    <div class="settings-heading">
      <div><h2>Secret</h2><p>ここへ移動した謎の機能</p></div>
    </div>
    ${settingToggle("animationMode", "謎のアニメーションモード", "光と浮遊がサイト全体を動き回ります")}
    ${settingToggle("newYearCountdown", "新年カウントダウンモード", "各ページの上部に元日までの残り時間を表示し、時期に合わせて季節の装飾を切り替える")}
  </section>`;
}

function importSettings() {
  const example = escapeHtml(
    JSON.stringify(
      {
        name: "My Theme",
        version: 1,
        settings: {
          theme: "dark",
          themePinned: true,
          surface: "monochrome",
          accent: "custom",
          customColor: "#ffff99",
          corners: "soft",
          density: "comfortable",
          motion: "standard",
        },
      },
      null,
      2,
    ),
  );
  return `<section class="settings-card floating settings-import">
    <div class="settings-heading">
      <div><h2>External Theme</h2><p>外部テーマをJSONから読み込む</p></div>
    </div>
    <div class="theme-file-actions">
      <label class="theme-import-button">
        ${icon("upload")}テーマJSONを選ぶ
        <input type="file" accept="application/json,.json" data-theme-import>
      </label>
      <button type="button" class="theme-import-button" data-theme-export>${icon("download")}テーマJSONを保存</button>
    </div>
    <small class="theme-import-note">読み込めるのは外観設定だけです。HTML、CSS、JavaScript、外部URLは実行しません。</small>
    <details class="theme-guide">
      <summary>テーマ作成ガイドライン</summary>
      <div>
        <p><code>version</code>は1、設定値は<code>settings</code>の中へ書きます。記載しない項目は現在の設定を維持します。</p>
        <ul>
          <li><code>theme</code>: light / dark</li>
          <li><code>surface</code>: standard / material / fluent / paper / shadowless / monochrome</li>
          <li><code>accent</code>: standard / lavender / mint / peach / custom</li>
          <li><code>customColor</code>: #から始まる6桁のカラーコード</li>
          <li><code>corners</code>: soft / round / precise</li>
          <li><code>density</code>: comfortable / compact</li>
          <li><code>motion</code>: standard / smooth / snappy / none</li>
        </ul>
        <pre><code>${example}</code></pre>
      </div>
    </details>
  </section>`;
}

export function renderAppearanceLab() {
  return `${pageHero()}
    <section class="section wrap appearance-lab">
      <div class="settings-grid">
        ${motionSettings()}
        ${headerSettings()}
        ${themeSettings()}
        ${shapeSettings()}
        <div class="settings-secret-pair">
          ${accessibilitySettings()}
          ${secretSettings()}
        </div>
        ${importSettings()}
      </div>
      <div class="settings-reset floating">
        <div><strong>最初の見た目へ戻す</strong><small>このページの設定だけをリセットします。</small></div>
        <button type="button" data-reset-appearance>${icon("reset")}リセット</button>
      </div>
    </section>`;
}

function syncThemeControls() {
  const theme = resolvedTheme();
  const switcher = document.querySelector(".theme-switch");
  if (switcher) switcher.dataset.active = theme;
  document.querySelectorAll("[data-theme-option]").forEach((button) => {
    const active = button.dataset.themeOption === theme;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function currentAccentPreviewColor() {
  switch (appearanceSettings.accent) {
    case "standard":
      return "#ffff99";
    case "lavender":
      return "#dcd7ff";
    case "mint":
      return "#ccefdc";
    case "peach":
      return "#ffd8c3";
    case "custom":
    default:
      return appearanceSettings.customColor;
  }
}

let countdownTimer;

const seasonSymbols = { winter: "⛄", christmas: "🎄", newyear: "🎍" };

function syncCountdown() {
  const root = document.documentElement;
  const current = document.querySelector("[data-new-year-countdown]");
  if (!appearanceSettings.newYearCountdown) {
    current?.remove();
    delete root.dataset.countdownSeason;
    clearInterval(countdownTimer);
    countdownTimer = undefined;
    return;
  }
  if (countdownTimer !== undefined) return;

  const hero = document.querySelector("main .hero, main .page-hero > .wrap");
  const countdown = document.createElement("aside");
  countdown.className = "new-year-countdown";
  countdown.dataset.newYearCountdown = "";
  countdown.setAttribute("aria-label", translate("新年カウントダウン"));
  countdown.innerHTML = `
    <span class="countdown-decoration" aria-hidden="true" hidden></span>
    <div class="countdown-panel">
      <p data-countdown-target></p>
      <p class="countdown-time" data-countdown-time></p>
    </div>`;
  hero?.append(countdown);

  const decoration = countdown.querySelector(".countdown-decoration");
  const target = countdown.querySelector("[data-countdown-target]");
  const time = countdown.querySelector("[data-countdown-time]");
  const update = () => {
    const now = Date.now();
    const offset = 9 * 60 * 60 * 1000;
    const japanDate = new Date(now + offset);
    const month = japanDate.getUTCMonth();
    const day = japanDate.getUTCDate();
    const season =
      month === 11
        ? day >= 20 && day <= 25
          ? "christmas"
          : "winter"
        : month === 0 && day <= 7
          ? "newyear"
          : "";
    if ((root.dataset.countdownSeason || "") !== season) {
      if (season) root.dataset.countdownSeason = season;
      else delete root.dataset.countdownSeason;
      decoration.textContent = seasonSymbols[season] || "";
      decoration.hidden = !season;
    }
    if (month === 0 && day === 1) {
      target.textContent = "";
      time.textContent = translate("あけましておめでとうございます");
      return;
    }
    const nextYear = japanDate.getUTCFullYear() + 1;
    const seconds = Math.ceil((Date.UTC(nextYear, 0, 1) - offset - now) / 1000);
    const days = Math.floor(seconds / 86400);
    const clock = [
      Math.floor(seconds / 3600) % 24,
      Math.floor(seconds / 60) % 60,
      seconds % 60,
    ]
      .map((value) => String(value).padStart(2, "0"))
      .join(":");
    const english = currentLanguage() === "en";
    target.textContent = english
      ? `Until January 1, ${nextYear}, 00:00 JST`
      : `${nextYear}年1月1日 0:00（日本時間）まで`;
    time.textContent = english ? `${days}d ${clock}` : `${days}日 ${clock}`;
  };
  update();
  countdownTimer = setInterval(update, 1000);
}

function setupSecretSettings() {
  const trigger = document.querySelector("[data-secret-trigger]");
  const panel = document.getElementById("appearance-secret");
  let taps = 0;
  let firstTap = 0;

  trigger.addEventListener("click", () => {
    if (!panel.hidden) {
      panel.scrollIntoView({ block: "nearest" });
      return;
    }
    const now = performance.now();
    if (!taps || now - firstTap > 1800) {
      firstTap = now;
      taps = 0;
    }
    if (++taps < 5) return;
    appearanceSettings.secretUnlocked = true;
    saveSettings();
    syncControls();
    panel.querySelector("button")?.focus();
  });
}

function syncControls() {
  const secretVisible =
    appearanceSettings.secretUnlocked ||
    appearanceSettings.animationMode ||
    appearanceSettings.newYearCountdown;
  const secret = document.getElementById("appearance-secret");
  if (secret) secret.hidden = !secretVisible;
  document
    .querySelector("[data-secret-trigger]")
    ?.setAttribute("aria-expanded", String(secretVisible));

  document.querySelectorAll("[data-setting]").forEach((button) => {
    button.setAttribute(
      "aria-pressed",
      String(
        appearanceSettings[button.dataset.setting] === button.dataset.value,
      ),
    );
  });

  document.querySelectorAll("[data-setting-toggle]").forEach((button) => {
    button.setAttribute(
      "aria-checked",
      String(Boolean(appearanceSettings[button.dataset.settingToggle])),
    );
  });

  const colorPicker = document.querySelector(".color-picker");
  colorPicker?.classList.toggle(
    "active",
    appearanceSettings.accent === "custom",
  );

  const colorInput = document.querySelector("[data-custom-color]");
  if (colorInput) {
    colorInput.value = appearanceSettings.customColor;
    colorInput
      .closest(".color-picker")
      ?.querySelector("span")
      ?.style.setProperty("--picked-color", currentAccentPreviewColor());
  }

  syncThemeControls();
}

function playPreview(selector, className) {
  const target = document.querySelector(selector);
  if (!target) return;
  target.classList.remove(className);
  void target.offsetWidth;
  target.classList.add(className);
}

function updateSetting(key, value) {
  appearanceSettings[key] = value;
  saveSettings();
  applyAppearance();
  syncControls();
}

function rangeUnit(key) {
  if (["uiScale", "startScale", "headerTransparency"].includes(key)) return "%";
  if (["travel", "blur", "headerBlur"].includes(key)) return "px";
  return "ms";
}

function rangeProgress(value, min, max) {
  return `${((value - min) / (max - min)) * 100}%`;
}

function syncRangeOutputs() {
  document.querySelectorAll("[data-setting-range]").forEach((input) => {
    const key = input.dataset.settingRange;
    const value = appearanceSettings[key];
    input.value = value;
    input.style.setProperty(
      "--range-progress",
      rangeProgress(value, Number(input.min), Number(input.max)),
    );
    const shown = key === "startScale" ? (value / 10).toFixed(1) : value;
    const output = document.querySelector(`[data-setting-output="${key}"]`);
    if (output) output.textContent = `${shown}${rangeUnit(key)}`;
  });
}

async function importTheme(file) {
  if (!file) return;
  try {
    if (file.size > 128 * 1024) throw new Error("ファイルが大きすぎます");
    const imported = JSON.parse(await file.text());
    if (imported.version !== 1 || !imported.settings) {
      throw new Error("version 1のsettingsが必要です");
    }
    if (
      typeof imported.settings !== "object" ||
      Array.isArray(imported.settings)
    ) {
      throw new Error("settingsには設定の一覧を指定してください");
    }
    if (
      Object.hasOwn(imported.settings, "customColor") &&
      (typeof imported.settings.customColor !== "string" ||
        !/^#[0-9a-f]{6}$/i.test(imported.settings.customColor))
    ) {
      throw new Error("差し色は #RRGGBB で指定してください");
    }
    appearanceSettings = normalizeSettings(
      imported.settings,
      appearanceSettings,
    );
    saveSettings();
    applyAppearance();
    syncControls();
    syncRangeOutputs();
    showStatus(`${String(imported.name || "THEME").slice(0, 40)} // IMPORTED`);
  } catch (error) {
    showStatus(`IMPORT ERROR // ${translate(error.message)}`);
  }
}

export function setupAppearanceControls() {
  if (!document.querySelector(".appearance-lab")) return;
  setupSecretSettings();

  document.querySelectorAll("[data-setting]").forEach((button) => {
    button.addEventListener("click", () => {
      const { setting, value } = button.dataset;
      appearanceSettings[setting] = value;
      if (setting === "theme") {
        appearanceSettings.themePinned = true;
        clearTemporaryTheme();
      }
      if (setting === "motion")
        Object.assign(appearanceSettings, motionPresets[value]);
      saveSettings();
      applyAppearance();
      syncControls();
      if (setting === "motion") {
        syncRangeOutputs();
        playPreview("[data-motion-preview]", "preview-play");
      }
    });
  });

  document.querySelectorAll("[data-setting-range]").forEach((input) => {
    input.addEventListener("input", () => {
      const key = input.dataset.settingRange;
      const value = Number(input.value);
      appearanceSettings[key] = value;
      if (
        ["duration", "stagger", "travel", "blur", "startScale"].includes(key)
      ) {
        appearanceSettings.motion = "custom";
      }
      saveSettings();
      applyAppearance();
      syncRangeOutputs();
      syncControls();
    });
  });

  document.querySelectorAll("[data-setting-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      const key = button.dataset.settingToggle;
      const nextValue = !appearanceSettings[key];
      if (key === "themePinned" && nextValue)
        appearanceSettings.theme = resolvedTheme();
      if (key === "themePinned") clearTemporaryTheme();
      updateSetting(key, nextValue);
      if (key === "animationMode" && nextValue) animationSweep();
    });
  });

  document
    .querySelector("[data-play-preview]")
    ?.addEventListener("click", () =>
      playPreview("[data-motion-preview]", "preview-play"),
    );
  document
    .querySelector("[data-custom-color]")
    ?.addEventListener("input", (event) => {
      const value = event.currentTarget.value;
      if (!/^#[0-9a-f]{6}$/i.test(value)) return;
      appearanceSettings.customColor = value;
      appearanceSettings.accent = "custom";
      saveSettings();
      applyAppearance();
      event.currentTarget
        .closest(".color-picker")
        ?.querySelector("span")
        ?.style.setProperty("--picked-color", value);
      syncControls();
    });
  document
    .querySelector("[data-theme-import]")
    ?.addEventListener("change", (event) => {
      importTheme(event.currentTarget.files?.[0]);
      event.currentTarget.value = "";
    });
  document
    .querySelector("[data-theme-export]")
    ?.addEventListener("click", () => {
      const file = new Blob(
        [JSON.stringify({ version: 1, settings: appearanceSettings }, null, 2)],
        { type: "application/json" },
      );
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = "towapc-theme.json";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    });
  document
    .querySelector("[data-reset-appearance]")
    ?.addEventListener("click", () => {
      if (
        !window.confirm(
          translate("このブラウザーの外観設定を初期値に戻しますか？"),
        )
      )
        return;
      appearanceSettings = { ...defaults };
      saveSettings();
      applyAppearance();
      syncControls();
      syncRangeOutputs();
      showStatus("APPEARANCE // RESET");
    });
  syncControls();
}

export function setupTheme() {
  document.querySelectorAll("[data-theme-option]").forEach((button) => {
    button.addEventListener("click", () => {
      temporaryTheme = button.dataset.themeOption;
      appearanceSettings.themePinned = false;
      try {
        sessionStorage.setItem(TEMP_THEME_KEY, temporaryTheme);
      } catch {}
      saveSettings();
      applyAppearance();
      syncControls();
    });
  });
  matchMedia("(prefers-color-scheme:dark)").addEventListener("change", () => {
    if (appearanceSettings.themePinned) return;
    clearTemporaryTheme();
    applyAppearance();
    syncThemeControls();
  });
  syncThemeControls();
}

export function disableAnimationMode() {
  if (!appearanceSettings.animationMode) return false;
  appearanceSettings.animationMode = false;
  saveSettings();
  applyAppearance();
  syncControls();
  showStatus("ANIMATION MODE // OFF");
  return true;
}
