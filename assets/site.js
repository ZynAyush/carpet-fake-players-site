(() => {
  const root = document.documentElement;
  const read = (key, fallback) => { try { return localStorage.getItem(key) || fallback; } catch (_) { return fallback; } };
  const write = (key, value) => { try { localStorage.setItem(key, value); } catch (_) {} };

  const savedTheme = read("cfp-theme", "dark");
  root.dataset.theme = savedTheme === "light" ? "light" : "dark";
  document.querySelectorAll("[data-theme-toggle]").forEach(button => {
    button.addEventListener("click", () => {
      const next = root.dataset.theme === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      write("cfp-theme", next);
      button.setAttribute("aria-label", next === "dark" ? "Switch to light theme" : "Switch to dark theme");
      button.textContent = next === "dark" ? "◐" : "☼";
    });
  });

  const mobileMenu = document.querySelector("[data-mobile-menu]");
  document.querySelectorAll(".mobile-menu-button").forEach(button => button.addEventListener("click", () => {
    mobileMenu?.classList.toggle("open");
  }));

  const sidebar = document.getElementById("doc-sidebar");
  const backdrop = document.querySelector("[data-sidebar-backdrop]");
  const openSidebar = () => { sidebar?.classList.add("open"); backdrop?.classList.add("open"); document.body.style.overflow = "hidden"; };
  const closeSidebar = () => { sidebar?.classList.remove("open"); backdrop?.classList.remove("open"); document.body.style.overflow = ""; };
  document.querySelectorAll("[data-sidebar-open]").forEach(button => button.addEventListener("click", openSidebar));
  backdrop?.addEventListener("click", closeSidebar);
  sidebar?.querySelectorAll("a").forEach(link => link.addEventListener("click", closeSidebar));
  document.addEventListener("keydown", event => { if (event.key === "Escape") closeSidebar(); });

  const searchDialog = document.getElementById("search-dialog");
  const searchInput = document.getElementById("search-input");
  const resultBox = document.getElementById("search-results");
  const openSearch = () => { if (!searchDialog) return; if (!searchDialog.open) searchDialog.showModal(); setTimeout(() => searchInput?.focus(), 40); };
  const closeSearch = () => { if (searchDialog?.open) searchDialog.close(); };
  document.querySelectorAll("[data-search-open]").forEach(button => button.addEventListener("click", openSearch));
  document.querySelectorAll("[data-search-close]").forEach(button => button.addEventListener("click", closeSearch));
  document.addEventListener("keydown", event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") { event.preventDefault(); openSearch(); }
    if (event.key === "Escape") closeSearch();
  });
  searchInput?.addEventListener("input", () => {
    const query = searchInput.value.trim().toLowerCase();
    let shown = 0;
    resultBox?.querySelectorAll(".search-result").forEach(link => {
      const match = !query || link.textContent.toLowerCase().includes(query);
      link.hidden = !match;
      if (match) shown++;
    });
    let empty = resultBox?.querySelector(".search-empty");
    if (!empty && resultBox) { empty = document.createElement("div"); empty.className = "search-empty"; empty.textContent = "No matching pages. Try a different search."; resultBox.append(empty); }
    if (empty) empty.hidden = shown > 0;
  });

  const settings = document.getElementById("settings-dialog");
  document.querySelectorAll("[data-settings-open]").forEach(button => button.addEventListener("click", () => settings?.showModal()));
  document.querySelectorAll("[data-settings-close]").forEach(button => button.addEventListener("click", () => settings?.close()));
  const pageWidth = document.getElementById("page-width"), pageOut = document.getElementById("page-width-value");
  const contentWidth = document.getElementById("content-width"), contentOut = document.getElementById("content-width-value");
  const mode = document.getElementById("layout-mode");
  const applyWidth = () => {
    const selectedMode = mode?.value || "centered";
    if (mode) root.dataset.layout = selectedMode;
    if (pageWidth) {
      const maxWidth = selectedMode === "wide" ? 1480 : selectedMode === "full" ? 1600 : Number(pageWidth.value);
      if (selectedMode !== "centered") pageWidth.value = String(maxWidth);
      root.style.setProperty("--page-max", selectedMode === "full" ? "100vw" : maxWidth + "px");
      if (pageOut) pageOut.textContent = maxWidth + "px";
    }
    if (contentWidth) {
      root.style.setProperty("--content-max", contentWidth.value + "px");
      if (contentOut) contentOut.textContent = contentWidth.value + "px";
    }
  };
  pageWidth?.addEventListener("input", () => {
    if (mode && mode.value !== "centered") mode.value = "centered";
    applyWidth();
  });
  contentWidth?.addEventListener("input", applyWidth);
  mode?.addEventListener("change", applyWidth);
  document.getElementById("spotlight-toggle")?.addEventListener("change", event => document.body.classList.toggle("spotlight-mode", event.target.checked));

  document.querySelectorAll("[data-copy]").forEach(button => button.addEventListener("click", async () => {
    const text = button.getAttribute("data-copy") || "";
    try { await navigator.clipboard.writeText(text); button.textContent = "Copied"; }
    catch (_) { button.textContent = "Select and copy"; }
    setTimeout(() => { button.textContent = "Copy command"; }, 1400);
  }));

  const backtop = document.querySelector("[data-backtop]");
  const updateBacktop = () => backtop?.classList.toggle("visible", window.scrollY > 550);
  window.addEventListener("scroll", updateBacktop, { passive: true });
  backtop?.addEventListener("click", () => window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
  updateBacktop();

  const toc = [...document.querySelectorAll(".toc-link")];
  const sidebarLinks = [...document.querySelectorAll(".sidebar-link[data-section]")];
  const sections = [...document.querySelectorAll(".doc-section[id]")];
  if (sections.length && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      const visible = entries.filter(entry => entry.isIntersecting).sort((a,b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (!visible) return;
      toc.forEach(link => link.classList.toggle("active", link.getAttribute("href") === "#" + visible.target.id));
      sidebarLinks.forEach(link => {
        const active = link.dataset.section === visible.target.id;
        link.classList.toggle("active", active);
        if (active) link.setAttribute("aria-current", "location"); else link.removeAttribute("aria-current");
      });
    }, { rootMargin: "-110px 0px -68% 0px", threshold: 0 });
    sections.forEach(section => observer.observe(section));
  }

  document.querySelectorAll("[data-route]").forEach(link => {
    const path = location.pathname;
    const route = path.includes("/docs/") ? "docs" : path.includes("/changelog/") ? "changelog" : "home";
    if (link.dataset.route === route) link.setAttribute("aria-current", "page");
  });
})();