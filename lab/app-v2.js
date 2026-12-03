import {
  appearanceSettings,
  applyAppearance,
  disableAnimationMode,
  setupAppearanceControls,
  setupTheme,
} from "./appearance-settings.js";
import { setupCookieConsent } from "./cookie-consent.js";
import { setupAccessibilityMenu } from "./accessibility-menu.js";
import { setupShredEgg } from "./easter-eggs.js";
import {
  handleMemberDialogEscape,
  setupMemberDialogs,
} from "./member-dialog.js";
import {
  newsResults,
  newsView,
  productResults,
  productView,
  renderFooterContacts,
  renderFooterLinks,
} from "./page-views.js";
import {
  handleProjectDialogEscape,
  setupProjectDialogs,
} from "./project-dialog.js";
import { loadSiteData, site } from "./site-data.js";
import { newsTagLabels, productTypeLabels } from "./site-schema.js";
import { localizeHref, localizeMarkup, siteBase, translate } from "./locale.js";
import { icon } from "./ui.js";

const headerRoutes = [
  ["", "Home"],
  ["products", "Products"],
  ["news", "News"],
  ["about", "About"],
  ["contact", "Contact"],
];
const NAV_FROM_KEY = "towapc-lab-nav-from";
const NAV_SKIP_KEY = "towapc-lab-nav-skip";
const NAV_ACTIVE_UNTIL_KEY = "towapc-lab-nav-active-until";
let pendingNavigationRoute = null;
let skipNavigationAnimation = false;
let navigationPositioned = false;

try {
  pendingNavigationRoute = sessionStorage.getItem(NAV_FROM_KEY);
  skipNavigationAnimation = sessionStorage.getItem(NAV_SKIP_KEY) === "true";
} catch {}

function headerNavigation() {
  const links = headerRoutes
    .map(
      ([path, label]) =>
        `<a href="/${path ? `${path}/` : ""}" data-route="${path}">${label}</a>`,
    )
    .join("");
  return `<span class="nav-selection"></span>${links}`;
}

function currentLocation(pathname = location.pathname) {
  const base = siteBase();
  if (base && pathname.startsWith(base + "/"))
    pathname = pathname.slice(base.length);
  const parts = pathname
    .replace(/^\/en(?=\/|$)/, "")
    .split("/")
    .filter(Boolean);
  return { route: parts[0] || "", id: parts[1] || "" };
}

function renderNavigation(route) {
  const nav = document.querySelector(".header nav");
  if (!nav.querySelector("[data-route]"))
    nav.innerHTML = localizeMarkup(headerNavigation());
  nav.querySelectorAll("[data-route]").forEach((link) => {
    const active = link.dataset.route === route;
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
}

function renderFooterNavigation() {
  document.querySelector("[data-footer-links]").innerHTML =
    localizeMarkup(renderFooterLinks());
  document.querySelector("[data-footer-contact]").innerHTML = localizeMarkup(
    renderFooterContacts(),
  );
}

function resetMenu() {
  const nav = document.querySelector(".header nav");
  const button = document.querySelector(".menu-button");
  nav.classList.remove("open");
  document.body.classList.remove("menu-open");
  document.body.style.removeProperty("--menu-scroll-y");
  button.setAttribute("aria-expanded", "false");
  button.setAttribute("aria-label", translate("メニューを開く"));
  button.classList.remove("is-open");
}

const latinTitles = new Intl.Collator("en", {
  sensitivity: "base",
  numeric: true,
});
const japaneseTitles = new Intl.Collator("ja", {
  sensitivity: "base",
  numeric: true,
});

function searchable(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .toLocaleLowerCase("ja");
}

function catalogItems(kind, items, titleKey, filterKey, filter) {
  const query = searchable(
    document.querySelector("[data-catalog-search]")?.value,
  );
  const words = query.split(/\s+/).filter(Boolean);
  const order = document.querySelector("[data-catalog-sort]")?.value;
  const matching = items.filter((item) => {
    if (filter !== "all" && item[filterKey] !== filter) return false;
    const haystack = searchable(
      [
        item[titleKey],
        item.reading,
        item.description,
        item.date,
        item.body,
        newsTagLabels[item.tag],
        productTypeLabels[item.type],
        translate(productTypeLabels[item.type]),
      ]
        .filter(Boolean)
        .join(" "),
    );
    return words.every((word) => haystack.includes(word));
  });

  if (order === "views") {
    const views = site.catalogViews[kind];
    if (views) matching.sort((a, b) => (views[b.id] ?? 0) - (views[a.id] ?? 0));
  } else if (["az", "za", "kana", "kana-reverse"].includes(order)) {
    const kana = order === "kana" || order === "kana-reverse";
    const collator = kana ? japaneseTitles : latinTitles;
    const direction = order === "za" || order === "kana-reverse" ? -1 : 1;
    const title = (item) =>
      kana ? item.reading || item[titleKey] : item[titleKey];
    matching.sort((a, b) => direction * collator.compare(title(a), title(b)));
  }
  return matching;
}

function selectButton(button, selector) {
  document.querySelectorAll(selector).forEach((candidate) => {
    candidate.classList.toggle("active", candidate === button);
    candidate.setAttribute("aria-pressed", String(candidate === button));
  });
}

function renderProducts() {
  const filter =
    document.querySelector("[data-filter].active")?.dataset.filter || "all";
  const view =
    document.querySelector("[data-product-view].active")?.dataset.productView ||
    productView();
  const items = catalogItems("product", site.products, "name", "type", filter);
  document.getElementById("product-results").innerHTML = localizeMarkup(
    productResults(items, view),
  );
  setupProjectDialogs();
  reveal();
}

function filterProducts(button) {
  selectButton(button, "[data-filter]");
  renderProducts();
}

function switchProductView(button) {
  selectButton(button, "[data-product-view]");
  renderProducts();
}

function renderNewsResults() {
  const filter =
    document.querySelector("[data-news-filter].active")?.dataset.newsFilter ||
    "all";
  const view =
    document.querySelector("[data-news-view].active")?.dataset.newsView ||
    newsView();
  const items = catalogItems("news", site.news, "title", "tag", filter);
  document.getElementById("news-results").innerHTML = localizeMarkup(
    newsResults(items, view),
  );
  reveal();
}

function filterNews(button) {
  selectButton(button, "[data-news-filter]");
  renderNewsResults();
}

function switchNewsView(button) {
  selectButton(button, "[data-news-view]");
  renderNewsResults();
}

async function copyText(value) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    const field = document.createElement("textarea");
    field.value = value;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.append(field);
    field.select();
    const copied = document.execCommand("copy");
    field.remove();
    return copied;
  }
}

function setupContactActions() {
  document.querySelectorAll("[data-copy-email]").forEach((button) => {
    button.addEventListener("click", async () => {
      const copied = await copyText(button.dataset.copyEmail || "");
      const feedback = translate(
        copied ? "コピーしました" : "コピーできませんでした",
      );
      button.dataset.feedback = feedback;
      button.setAttribute("aria-label", feedback);
      window.setTimeout(() => {
        delete button.dataset.feedback;
        button.setAttribute("aria-label", translate("メールアドレスをコピー"));
      }, 1800);
    });
  });
}

function setupViewButtons(kind, applyView) {
  const attribute = `data-${kind}-view`;
  const buttons = [...document.querySelectorAll(`[${attribute}]`)];
  if (!buttons.length) return false;

  const storageKey = `towapc-lab-${kind}-view`;
  let savedView;
  try {
    savedView = localStorage.getItem(storageKey);
  } catch {}

  for (const button of buttons) {
    button.addEventListener("click", () => {
      try {
        localStorage.setItem(storageKey, button.getAttribute(attribute));
      } catch {}
      applyView(button);
    });
  }

  const savedButton = buttons.find(
    (button) => button.getAttribute(attribute) === savedView,
  );
  if (!savedButton || savedButton.getAttribute("aria-pressed") === "true")
    return false;

  applyView(savedButton);
  return true;
}

function setupPageControls() {
  document.querySelectorAll("[data-filter]").forEach((button) => {
    button.addEventListener("click", () => filterProducts(button));
  });
  const restoredProductView = setupViewButtons("product", switchProductView);
  document.querySelectorAll("[data-news-filter]").forEach((button) => {
    button.addEventListener("click", () => filterNews(button));
  });
  setupViewButtons("news", switchNewsView);
  const renderCatalog = document.querySelector("#product-results")
    ? renderProducts
    : renderNewsResults;
  document
    .querySelector("[data-catalog-search]")
    ?.addEventListener("input", renderCatalog);
  document
    .querySelector("[data-catalog-sort]")
    ?.addEventListener("change", renderCatalog);
  setupMemberDialogs();
  if (!restoredProductView) setupProjectDialogs();
  setupContactActions();
  setupAppearanceControls();
  setupShredEgg();
}

function showDataWarning(failures) {
  if (!failures.length) return;
  const warning = document.createElement("aside");
  warning.className = "data-warning";
  warning.setAttribute("role", "status");
  warning.textContent = translate(
    "一部の情報を読み込めませんでした。時間を置いて再読み込みしてください。",
  );
  document.getElementById("main").prepend(warning);
}

async function start() {
  const { route } = currentLocation();
  renderNavigation(route);
  resetMenu();
  requestAnimationFrame(positionSelection);

  reveal();

  const failures = await loadSiteData();
  renderFooterNavigation();
  setupPageControls();
  reveal();
  showDataWarning(failures);
}

let menuScrollY = 0;
let menuClosing;
let fullMenu;
const menuButton = document.querySelector(".menu-button");
const compactMenu = matchMedia("(max-width: 720px)");

function usesFullMenu() {
  return !["material", "fluent"].includes(
    document.documentElement.dataset.surface,
  );
}

function openFullMenu(nav) {
  if (!fullMenu) {
    fullMenu = document.createElement("dialog");
    fullMenu.className = "mobile-page-menu";
    fullMenu.id = "mobile-page-menu";
    fullMenu.setAttribute("aria-label", translate("メインナビゲーション"));
    fullMenu.innerHTML = `<div class="mobile-page-menu-inner">
      <div class="mobile-page-menu-top"><strong>TowaPC</strong><button type="button" autofocus aria-label="${translate("メニューを閉じる")}">${icon("close")}</button></div>
      <nav></nav>
    </div>`;
    fullMenu
      .querySelector("button")
      .addEventListener("click", () => setMenuState(false));
    fullMenu.addEventListener("cancel", (event) => {
      event.preventDefault();
      setMenuState(false);
    });
    document.body.append(fullMenu);
  }
  const links = [...nav.querySelectorAll("[data-route]")].map((link) =>
    link.cloneNode(true),
  );
  fullMenu.querySelector("nav").replaceChildren(...links);
  if (!fullMenu.open) fullMenu.showModal();
}

function setMenuLock(open) {
  if (open) {
    menuScrollY = window.scrollY;
    document.body.style.setProperty("--menu-scroll-y", `${menuScrollY}px`);
    document.body.classList.add("menu-open");
    return;
  }
  document.body.classList.remove("menu-open");
  document.body.style.removeProperty("--menu-scroll-y");
  window.scrollTo({ top: menuScrollY, behavior: "instant" });
}

function setMenuState(open) {
  const nav = document.querySelector(".header nav");
  const button = menuButton;
  clearTimeout(menuClosing);
  if (open) {
    if (!document.body.classList.contains("menu-open")) setMenuLock(true);
    document.body.classList.remove("menu-closing");
    nav.classList.remove("menu-closing");
    if (usesFullMenu()) {
      openFullMenu(nav);
      fullMenu.removeAttribute("data-closing");
      button.setAttribute("aria-controls", fullMenu.id);
    } else {
      nav.classList.add("open");
      button.setAttribute("aria-controls", "main-navigation");
    }
  } else if (document.body.classList.contains("menu-open")) {
    document.body.classList.add("menu-closing");
    const active = fullMenu?.open ? fullMenu : nav;
    if (active === fullMenu) active.dataset.closing = "";
    else active.classList.add("menu-closing");
    const finish = () => {
      if (fullMenu?.open) fullMenu.close();
      nav.classList.remove("open", "menu-closing");
      document.body.classList.remove("menu-closing");
      setMenuLock(false);
      if (compactMenu.matches) button.focus({ preventScroll: true });
    };
    if (
      !compactMenu.matches ||
      appearanceSettings.reduceMotion ||
      appearanceSettings.motion === "none" ||
      document.documentElement.hasAttribute("data-a11y-motion") ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      finish();
    else menuClosing = setTimeout(finish, 220);
  }
  button.setAttribute("aria-expanded", String(open));
  button.setAttribute(
    "aria-label",
    translate(open ? "メニューを閉じる" : "メニューを開く"),
  );
  button.classList.toggle("is-open", open);
}

function setupCompactNavigation() {
  const compact = compactMenu;
  const header = document.querySelector(".header");
  const hero = document.querySelector(".catalog-hero-row");
  const search = hero?.querySelector('[role="search"]');

  function updateLayout() {
    if (
      document.body.classList.contains("menu-open") &&
      (!compact.matches ||
        (fullMenu?.open && !usesFullMenu()) ||
        (header.querySelector("nav.open") && usesFullMenu()))
    ) {
      setMenuState(false);
    }
    if (!search) return;
    const destination =
      compact.matches && document.documentElement.dataset.surface === "material"
        ? header
        : hero;
    if (search.parentElement === destination) return;
    const active = document.activeElement;
    destination.append(search);
    if (search.contains(active)) active.focus({ preventScroll: true });
  }

  compact.addEventListener("change", updateLayout);
  new MutationObserver(updateLayout).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-surface"],
  });
  updateLayout();
}

let observer;

function reveal() {
  const items = [...document.querySelectorAll(".floating,.section-heading")];
  if (
    matchMedia("(prefers-reduced-motion:reduce)").matches ||
    appearanceSettings.reduceMotion ||
    appearanceSettings.motion === "none"
  ) {
    observer?.disconnect();
    observer = null;
    items.forEach((element) => {
      element.classList.add("reveal", "is-visible");
      element.dataset.revealReady = "true";
      element.classList.remove("play-reveal");
    });
    return;
  }
  if (!observer) {
    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const target = entry.target;
          target.style.setProperty(
            "--reveal-delay",
            `${target.dataset.revealDelay || 0}ms`,
          );
          target.classList.add("is-visible", "play-reveal");
          target.addEventListener(
            "animationend",
            () => target.classList.remove("play-reveal"),
            { once: true },
          );
          observer?.unobserve(target);
        });
      },
      { threshold: 0.08 },
    );
  }
  items.forEach((element, index) => {
    if (element.dataset.revealReady === "true") return;
    element.dataset.revealReady = "true";
    element.classList.add("reveal");
    element.dataset.revealDelay = String(
      (index % 4) * appearanceSettings.stagger,
    );

    const initiallyVisible =
      element.getBoundingClientRect().top <= window.innerHeight * 1.05;

    if (initiallyVisible) {
      element.classList.remove("reveal", "play-reveal");
      element.classList.add("is-visible");
      return;
    }

    element.classList.add("reveal");
    element.classList.remove("is-visible", "play-reveal");
    observer.observe(element);
  });
}

function positionSelection() {
  const nav = document.querySelector(".header nav");
  if (!nav) return;
  const selected = nav.querySelector(
    ":scope>a.active,:scope>details.active-group>summary",
  );
  const pill = nav.querySelector(".nav-selection");
  if (!pill) return;
  if (!selected || !nav.offsetWidth) {
    pill.style.opacity = "0";
    return;
  }
  const placePill = (target) => {
    pill.style.opacity = "1";
    pill.style.width = `${target.offsetWidth}px`;
    pill.style.height = `${target.offsetHeight}px`;
    pill.style.transform = `translate(${target.offsetLeft}px,${target.offsetTop}px)`;
  };
  const markAnimationActive = (duration) => {
    const until = Date.now() + duration;
    try {
      sessionStorage.setItem(NAV_ACTIVE_UNTIL_KEY, String(until));
    } catch {}
    window.setTimeout(() => {
      try {
        if (Number(sessionStorage.getItem(NAV_ACTIVE_UNTIL_KEY)) === until)
          sessionStorage.removeItem(NAV_ACTIVE_UNTIL_KEY);
      } catch {}
    }, duration);
  };
  const hasPendingNavigation = pendingNavigationRoute !== null;
  const previous = hasPendingNavigation
    ? nav.querySelector(`[data-route="${CSS.escape(pendingNavigationRoute)}"]`)
    : null;
  const animate =
    !navigationPositioned &&
    previous &&
    previous !== selected &&
    !skipNavigationAnimation &&
    !appearanceSettings.reduceMotion &&
    !matchMedia("(prefers-reduced-motion:reduce)").matches &&
    appearanceSettings.motion !== "none";
  const appearAtHome =
    !navigationPositioned &&
    hasPendingNavigation &&
    !previous &&
    selected.dataset.route === "" &&
    !skipNavigationAnimation &&
    !appearanceSettings.reduceMotion &&
    !matchMedia("(prefers-reduced-motion:reduce)").matches &&
    appearanceSettings.motion !== "none";

  navigationPositioned = true;
  pendingNavigationRoute = null;
  try {
    sessionStorage.removeItem(NAV_FROM_KEY);
    sessionStorage.removeItem(NAV_SKIP_KEY);
  } catch {}

  if (animate) {
    markAnimationActive(420);
    nav.classList.remove("nav-ready");
    placePill(previous);
    void pill.offsetWidth;
    nav.classList.add("nav-ready");
    requestAnimationFrame(() => placePill(selected));
    return;
  }
  if (appearAtHome) {
    markAnimationActive(260);
    nav.classList.remove("nav-ready");
    placePill(selected);
    pill.style.opacity = "0";
    void pill.offsetWidth;
    nav.classList.add("nav-ready");
    requestAnimationFrame(() => (pill.style.opacity = "1"));
    return;
  }
  placePill(selected);
  requestAnimationFrame(() => nav.classList.add("nav-ready"));
}

function migrateLegacyHash() {
  if (location.hash.startsWith("#/")) {
    location.replace(localizeHref(location.hash.slice(1).replace(/\/?$/, "/")));
  }
}

document.querySelector(".menu-button").addEventListener("click", () => {
  setMenuState(menuButton.getAttribute("aria-expanded") !== "true");
});

document.addEventListener("click", (event) => {
  document.querySelectorAll(".site-language[open]").forEach((picker) => {
    if (!picker.contains(event.target)) picker.open = false;
  });
  const nav = document.querySelector(".header nav");
  if (
    nav.classList.contains("open") &&
    !event.target.closest(".header nav") &&
    !event.target.closest(".menu-button")
  ) {
    setMenuState(false);
  }
  const link = event.target.closest("a[href]");
  if (
    !link ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  const destination = new URL(link.href, location.href);
  if (destination.origin !== location.origin) return;
  const destinationRoute = currentLocation(destination.pathname).route;
  if (!headerRoutes.some(([route]) => route === destinationRoute)) return;
  try {
    const now = Date.now();
    const animationUntil = Number(sessionStorage.getItem(NAV_ACTIVE_UNTIL_KEY));
    sessionStorage.setItem(NAV_FROM_KEY, currentLocation().route);
    sessionStorage.setItem(NAV_SKIP_KEY, String(animationUntil > now));
    if (animationUntil > now) sessionStorage.removeItem(NAV_ACTIVE_UNTIL_KEY);
  } catch {}
});

document.querySelector(".back-top").addEventListener("click", () => {
  const reduceMotion =
    appearanceSettings.reduceMotion ||
    document.documentElement.hasAttribute("data-a11y-motion") ||
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduceMotion ? "instant" : "smooth" });
});

window.addEventListener("resize", positionSelection);
document.addEventListener("keydown", (event) => {
  const languagePicker = event.target.closest(".site-language[open]");
  if (event.key === "Escape" && languagePicker) {
    languagePicker.open = false;
    languagePicker.querySelector("summary").focus();
    return;
  }
  if (event.key === "Escape" && fullMenu?.open) return;
  if (handleMemberDialogEscape(event)) return;
  if (handleProjectDialogEscape(event)) return;
  if (
    event.key === "Escape" &&
    document.querySelector(".header nav")?.classList.contains("open")
  ) {
    setMenuState(false);
    return;
  }
  if (event.key === "Escape") disableAnimationMode();
});

document.fonts.ready.then(positionSelection);
applyAppearance();
setupAccessibilityMenu();
setupCompactNavigation();
requestAnimationFrame(() =>
  requestAnimationFrame(() =>
    document.documentElement.classList.add("theme-ready"),
  ),
);
setupTheme();
setupCookieConsent();
migrateLegacyHash();
start();
