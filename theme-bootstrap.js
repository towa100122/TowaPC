(function applyStoredThemeBeforePaint() {
  const root = document.documentElement;
  const systemTheme = matchMedia("(prefers-color-scheme:dark)").matches
    ? "dark"
    : "light";
  try {
    const settings = JSON.parse(
      localStorage.getItem("towapc-appearance-v1") || "{}",
    );
    root.toggleAttribute("data-kasane", settings.kasane === true);
    const pinnedTheme = ["light", "dark"].includes(settings.theme)
      ? settings.theme
      : systemTheme;
    const temporaryTheme = sessionStorage.getItem("towapc-temporary-theme");
    root.dataset.theme =
      settings.themePinned === true
        ? pinnedTheme
        : ["light", "dark"].includes(temporaryTheme)
          ? temporaryTheme
          : systemTheme;
    root.style.backgroundColor =
      root.dataset.theme === "dark" ? "#10120f" : "#f5f5f2";
    root.style.color = root.dataset.theme === "dark" ? "#f1f3ed" : "#242822";
    root.style.colorScheme = root.dataset.theme;
    document
      .querySelector("[data-theme-color]")
      ?.setAttribute(
        "content",
        root.dataset.theme === "dark" ? "#24261d" : "#f5e6ac",
      );
    root.dataset.themePinned = settings.themePinned === true ? "on" : "off";
    root.dataset.accent = settings.accent || "standard";
    root.dataset.surface =
      settings.surface === "liquid" ? "fluent" : settings.surface || "standard";
    root.dataset.corners = settings.corners || "soft";
    root.dataset.density = settings.density || "comfortable";
    root.dataset.glass = settings.glass === false ? "off" : "on";
    root.dataset.headerMotion = "none";
    root.toggleAttribute("data-reduce-motion", settings.reduceMotion === true);
    root.toggleAttribute(
      "data-underline-links",
      settings.underlineLinks === true,
    );
    root.style.setProperty(
      "--custom-accent",
      settings.customColor || "#ffff99",
    );
    root.style.setProperty(
      "--header-opacity",
      `${100 - (settings.headerTransparency ?? 42)}%`,
    );
    root.style.setProperty("--header-blur", `${settings.headerBlur ?? 14}px`);
  } catch {
    root.dataset.theme = systemTheme;
    root.style.backgroundColor = systemTheme === "dark" ? "#10120f" : "#f5f5f2";
    root.style.color = systemTheme === "dark" ? "#f1f3ed" : "#242822";
    root.style.colorScheme = systemTheme;
    document
      .querySelector("[data-theme-color]")
      ?.setAttribute("content", systemTheme === "dark" ? "#24261d" : "#f5e6ac");
  }
})();
