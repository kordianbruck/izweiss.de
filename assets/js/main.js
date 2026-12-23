(() => {
  // --- Sticky header scrolled state ---
  const header = document.getElementById("site-header");
  if (header) {
    const updateHeader = () => {
      header.classList.toggle("is-scrolled", window.scrollY > 10);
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
      }, 250);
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

  // --- Services coverage filter (and hero pathway quick-filter) ---
  const filterBar = document.querySelector("[data-services-filter]");
  const servicesGrid = document.querySelector("[data-services-grid]");
  if (filterBar && servicesGrid) {
    const buttons = Array.from(filterBar.querySelectorAll("[data-filter]"));
    const cards = Array.from(servicesGrid.querySelectorAll("[data-coverage]"));

    const applyFilter = (filter) => {
      buttons.forEach((b) => {
        const active = b.dataset.filter === filter;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });

      cards.forEach((card) => {
        const cov = card.dataset.coverage;
        const visible = filter === "all" || cov === "both" || cov === filter;
        card.classList.toggle("is-filtered-out", !visible);
      });
    };

    buttons.forEach((btn) => {
      btn.addEventListener("click", () => applyFilter(btn.dataset.filter));
    });

    document.querySelectorAll("[data-pathway-filter]").forEach((link) => {
      link.addEventListener("click", () => {
        const targetFilter = link.dataset.pathwayFilter;
        if (targetFilter) applyFilter(targetFilter);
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

  // --- Local Europe/Berlin live Sprechzeiten status & today highlight ---
  const statusEls = Array.from(document.querySelectorAll("[data-hours-status]"));
  if (statusEls.length) {
    const parseMinutes = (hhmm) => {
      const [h, m] = hhmm.split(":").map(Number);
      return h * 60 + m;
    };

    const getBerlinNow = () => {
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Berlin",
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).formatToParts(new Date());
      const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
      const dayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      const hour = Number(map.hour) % 24;
      const minute = Number(map.minute);
      return {
        dayIndex: dayMap[map.weekday] ?? 0,
        minutes: hour * 60 + minute,
      };
    };

    const evaluateSchedule = (schedule) => {
      const { dayIndex, minutes } = getBerlinNow();
      const byDay = new Map(schedule.map((item) => [Number(item.dayIndex), item]));
      const today = byDay.get(dayIndex);

      if (today && Array.isArray(today.intervals)) {
        for (const [start, end] of today.intervals) {
          const s = parseMinutes(start);
          const e = parseMinutes(end);
          if (minutes >= s && minutes < e) {
            return { open: true, dayIndex, text: `Aktuell geöffnet · bis ${end} Uhr` };
          }
          if (minutes < s) {
            return { open: false, dayIndex, text: `Ab ${start} Uhr geöffnet` };
          }
        }
      }

      for (let offset = 1; offset <= 7; offset++) {
        const nextDayIdx = (dayIndex + offset) % 7;
        const entry = byDay.get(nextDayIdx);
        if (entry && Array.isArray(entry.intervals) && entry.intervals.length) {
          const firstStart = entry.intervals[0][0];
          const dayLabel = offset === 1 ? "Morgen" : entry.shortDay || entry.day;
          return {
            open: false,
            dayIndex,
            text: `Nächste Sprechzeit: ${dayLabel} ${firstStart} Uhr`,
          };
        }
      }
      return null;
    };

    try {
      const firstSchedule = JSON.parse(statusEls[0].dataset.schedule || "[]");
      const result = evaluateSchedule(firstSchedule);
      if (result) {
        statusEls.forEach((el) => {
          el.textContent = result.text;
          el.classList.toggle("is-open", result.open);
          el.hidden = false;
        });
        document.querySelectorAll("[data-schedule-table] [data-day-index]").forEach((row) => {
          row.classList.toggle("is-today", Number(row.dataset.dayIndex) === result.dayIndex);
        });
      }
    } catch {
      // Fail silently and keep static schedule table intact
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
