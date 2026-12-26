/* CFP integration for the standalone XMASTTheme library. No floating controls. */
(() => {
  const start = () => {
    if (!window.XmasTheme) return;
    const features = ["snowDots", "snowFlakes", "buttonSnow", "garland", "ornaments", "icicles", "snowPile"];
    // Keep the site's established default: decorations start off.
    window.XmasTheme.init({
      snowDots: false, snowFlakes: false, snowDensity: "medium",
      buttonSnow: false, garland: false, ornaments: false,
      icicles: false, snowPile: false, ornamentLength: "medium"
    });
    document.querySelectorAll(".VPButton, .VPFeature, .VPNavBarMenuLink").forEach((el) => el.classList.add("xmas-snow-btn"));
    document.querySelectorAll(".VPNavBar, .VPContent, .VPDoc").forEach((el) => el.classList.add("xmas-solid"));
    window.XmasTheme.refreshButtons();
    document.querySelectorAll("[data-snow-toggle]").forEach((button) => {
      button.addEventListener("click", () => {
        // site.js handles the original snow layer; this adds the extra XMASTTheme effects.
        window.setTimeout(() => {
          features.forEach((key) => {
            const enabled = window.XmasTheme.isEnabled(key);
            if (enabled !== (button.getAttribute("aria-pressed") === "true")) window.XmasTheme.toggle(key);
          });
          window.XmasTheme.refreshButtons();
        }, 0);
      });
    });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
