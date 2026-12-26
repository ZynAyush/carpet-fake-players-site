/* CFP integration for the standalone XMASTTheme library. No floating controls. */
(() => {
  const start = () => {
    if (!window.XmasTheme) return;
    const features = ["snowDots", "snowFlakes", "buttonSnow", "garland", "ornaments", "icicles", "snowPile"];
    window.XmasTheme.init({
      snowDots: false, snowFlakes: false, snowDensity: "medium",
      buttonSnow: false, garland: false, ornaments: false,
      icicles: false, snowPile: false, ornamentLength: "medium"
    });
    document.querySelectorAll(".VPButton, .VPFeature, .VPNavBarMenuLink").forEach((el) => el.classList.add("xmas-snow-btn"));
    document.querySelectorAll(".VPNavBar, .VPContent, .VPDoc").forEach((el) => el.classList.add("xmas-solid"));
    const setSnow = (enabled) => {
      document.documentElement.classList.toggle("snow-mode", enabled);
      document.querySelectorAll("[data-snow-toggle]").forEach((button) => {
        button.setAttribute("aria-pressed", String(enabled));
        button.setAttribute("aria-label", `Snowfall: ${enabled ? "On" : "Off"}. Turn ${enabled ? "off" : "on"}.`);
        button.title = `Snowfall: ${enabled ? "On" : "Off"}`;
        button.classList.toggle("is-active", enabled);
        const state = button.querySelector("[data-snow-state]");
        if (state) state.textContent = enabled ? "On" : "Off";
      });
    };
    setSnow(false);
    document.querySelectorAll("[data-snow-toggle]").forEach((button) => {
      button.addEventListener("click", () => {
        const enabled = button.getAttribute("aria-pressed") !== "true";
        features.forEach((key) => {
          if (window.XmasTheme.isEnabled(key) !== enabled) window.XmasTheme.toggle(key);
        });
        window.XmasTheme.refreshButtons();
        setSnow(enabled);
      });
    });
    window.XmasTheme.refreshButtons();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
