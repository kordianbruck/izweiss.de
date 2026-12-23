(() => {
  const root = document.documentElement;
  root.classList.add("has-js");

  // --- Sticky header scrolled state ---
  const header = document.getElementById("site-header");
  if (header) {
    const updateHeader = () => {
      header.classList.toggle("is-scrolled", window.scrollY > 12);
    };
    updateHeader();
    window.addEventListener("scroll", updateHeader, { passive: true });
  }

  // --- Accessible mobile navigation drawer ---
  const toggleBtn = document.getElementById("menu-toggle");
  const closeBtn = document.getElementById("menu-close");
  const drawer = document.getElementById("mobile-nav");
  const backdrop = document.getElementById("drawer-backdrop");

  if (toggleBtn && drawer && backdrop) {
    let closeTimer = null;

    const openDrawer = () => {
      window.clearTimeout(closeTimer);
      drawer.hidden = false;
      backdrop.hidden = false;
      drawer.setAttribute("aria-hidden", "false");
      toggleBtn.setAttribute("aria-expanded", "true");
      document.body.classList.add("drawer-open");
      requestAnimationFrame(() => {
        drawer.classList.add("is-open");
        backdrop.classList.add("is-open");
        if (closeBtn) closeBtn.focus();
      });
    };

    const closeDrawer = () => {
      drawer.classList.remove("is-open");
      backdrop.classList.remove("is-open");
      drawer.setAttribute("aria-hidden", "true");
      toggleBtn.setAttribute("aria-expanded", "false");
      document.body.classList.remove("drawer-open");
      closeTimer = window.setTimeout(() => {
        drawer.hidden = true;
        backdrop.hidden = true;
      }, 280);
    };

    toggleBtn.addEventListener("click", openDrawer);
    if (closeBtn) closeBtn.addEventListener("click", closeDrawer);
    backdrop.addEventListener("click", closeDrawer);

    drawer.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeDrawer);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && drawer.classList.contains("is-open")) {
        closeDrawer();
        toggleBtn.focus();
      }
    });
  }

  // --- Services coverage filter ---
  const filterBar = document.querySelector("[data-services-filter]");
  const servicesGrid = document.querySelector("[data-services-grid]");
  if (filterBar && servicesGrid) {
    const buttons = Array.from(filterBar.querySelectorAll("[data-filter]"));
    const cards = Array.from(servicesGrid.querySelectorAll("[data-coverage]"));

    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const filter = btn.dataset.filter;
        buttons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", String(active));
        });

        cards.forEach((card) => {
          const cov = card.dataset.coverage;
          const visible = filter === "all" || cov === "both" || cov === filter;
          card.classList.toggle("is-filtered-out", !visible);
        });
      });
    });
  }

  // --- Active navigation highlight on scroll ---
  const navLinks = Array.from(document.querySelectorAll(".desktop-nav .nav-link"));
  const sections = navLinks
    .map((link) => {
      const hash = link.getAttribute("href")?.split("#")[1];
      if (!hash) return null;
      const el = document.getElementById(decodeURIComponent(hash));
      return el ? { link, el } : null;
    })
    .filter(Boolean);

  if (sections.length && "IntersectionObserver" in window) {
    const navObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            navLinks.forEach((l) => l.classList.remove("is-active"));
            const match = sections.find((s) => s.el === entry.target);
            if (match) match.link.classList.add("is-active");
          }
        });
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: 0 }
    );
    sections.forEach((s) => navObserver.observe(s.el));
  }

  // --- Progressive-enhancement scroll reveal ---
  const reveals = Array.from(document.querySelectorAll(".reveal"));
  if (reveals.length) {
    if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const revealObserver = new IntersectionObserver(
        (entries, obs) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              obs.unobserve(entry.target);
            }
          });
        },
        { rootMargin: "0px 0px -40px 0px", threshold: 0.08 }
      );
      reveals.forEach((el) => revealObserver.observe(el));
    } else {
      reveals.forEach((el) => el.classList.add("is-visible"));
    }
  }

  // --- DSGVO 2-click medatixx x.webtermin booking embed ---
  const embedBox = document.querySelector("[data-medatixx-embed]");
  if (embedBox) {
    const consentPanel = embedBox.querySelector("[data-embed-consent]");
    const loadBtn = embedBox.querySelector("[data-load-embed]");
    const target = embedBox.querySelector("[data-embed-target]");
    const externalLink = embedBox.querySelector("[data-external-booking-link]");
    const tabs = Array.from(embedBox.querySelectorAll("[data-calendar-tab]"));
    let activeURL = embedBox.dataset.bookingUrl || "";
    const iframeHeight = embedBox.dataset.iframeHeight || "760";
    let iframeEl = null;

    const mountIframe = (url) => {
      if (!target || !url) return;
      if (!iframeEl) {
        iframeEl = document.createElement("iframe");
        iframeEl.title = "Online-Terminbuchung (medatixx x.webtermin)";
        iframeEl.height = iframeHeight;
        iframeEl.loading = "eager";
        iframeEl.referrerPolicy = "strict-origin-when-cross-origin";
        iframeEl.allow = "clipboard-write";
        target.appendChild(iframeEl);
      }
      iframeEl.src = url;
      target.hidden = false;
      if (consentPanel) consentPanel.hidden = true;
    };

    if (loadBtn) {
      loadBtn.addEventListener("click", () => mountIframe(activeURL));
    }

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        activeURL = tab.dataset.calendarUrl || activeURL;
        tabs.forEach((t) => {
          const active = t === tab;
          t.classList.toggle("is-active", active);
          t.setAttribute("aria-selected", String(active));
        });
        if (externalLink && activeURL) externalLink.href = activeURL;
        if (iframeEl && activeURL) iframeEl.src = activeURL;
      });
    });
  }
})();
