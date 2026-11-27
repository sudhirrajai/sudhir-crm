/* ==========================================================================
   Pica — shared interactions
   Contents:
     1. Helpers
     2. Light / dark theme
     3. Sidebar (hide on desktop, drawer on mobile)
     4. Dropdown menus
     5. Command palette (⌘K)
     6. Dialogs & drawers
     7. Demo forms & toasts
     8. Tabs & segmented controls
     9. Tables (search, filters, sorting, selection, pagination)
     10. File drop, one-time code, misc
   ========================================================================== */

(() => {
  "use strict";

  /* 1. Helpers ------------------------------------------------------------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const saved = {
    get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } },
  };
  const root = document.documentElement;
  const desktop = matchMedia("(min-width: 68.01rem)");

  /* 2. Light / dark theme ------------------------------------------------- */
  const syncTheme = () => $$("[data-theme-toggle]").forEach((b) => b.setAttribute("aria-pressed", String(root.dataset.theme === "dark")));
  syncTheme();
  $$("[data-theme-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = root.dataset.theme === "dark" ? "light" : "dark";
      if (next === "dark") root.dataset.theme = "dark";
      else delete root.dataset.theme;
      saved.set("pica-theme", next);
      syncTheme();
      document.dispatchEvent(new CustomEvent("pica:theme", { detail: next }));
    });
  });

  /* 3. Sidebar ------------------------------------------------------------- */
  // Desktop: the menu button hides the sidebar (remembered between pages).
  // Below 68rem: it opens the sidebar as a drawer, closed by the scrim or Escape.
  const sidebar = $("#sidebar");
  const sideBtn = $("[data-sidebar-toggle]");
  if (sidebar && sideBtn) {
    const setDrawer = (open) => {
      sidebar.classList.toggle("is-open", open);
      document.body.classList.toggle("sidebar-open", open);
      sideBtn.setAttribute("aria-expanded", String(open));
    };
    const syncButton = () => {
      sideBtn.setAttribute("aria-expanded", String(desktop.matches ? !root.classList.contains("nav-hidden") : sidebar.classList.contains("is-open")));
    };
    sideBtn.addEventListener("click", () => {
      if (desktop.matches) {
        const hidden = root.classList.toggle("nav-hidden");
        saved.set("pica-nav", hidden ? "hidden" : "shown");
        syncButton();
        setTimeout(() => window.dispatchEvent(new Event("resize")), 260);
      } else {
        setDrawer(!sidebar.classList.contains("is-open"));
      }
    });
    $$("[data-sidebar-close]").forEach((el) => el.addEventListener("click", () => setDrawer(false)));
    document.addEventListener("keydown", (e) => e.key === "Escape" && sidebar.classList.contains("is-open") && setDrawer(false));
    desktop.addEventListener("change", () => { setDrawer(false); syncButton(); });
    syncButton();
  }

  /* 4. Dropdown menus ------------------------------------------------------ */
  const closeMenus = (keep) => {
    $$("[data-menu][aria-expanded='true']").forEach((b) => {
      if (b === keep) return;
      b.setAttribute("aria-expanded", "false");
      $(`#${b.getAttribute("aria-controls")}`)?.classList.remove("is-open");
    });
  };

  $$("[data-menu]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const menu = $(`#${btn.getAttribute("aria-controls")}`);
      if (!menu) return;
      const open = btn.getAttribute("aria-expanded") !== "true";
      closeMenus(btn);
      btn.setAttribute("aria-expanded", String(open));
      menu.classList.toggle("is-open", open);
      // Inside a scrolling table, the menu switches to fixed positioning
      if (open && btn.closest(".table-scroll")) {
        const r = btn.getBoundingClientRect();
        Object.assign(menu.style, { position: "fixed", right: `${innerWidth - r.right}px`, top: `${r.bottom + 6}px` });
        if (r.bottom + 6 + menu.offsetHeight > innerHeight) menu.style.top = `${r.top - menu.offsetHeight - 6}px`;
      }
    });
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".menu") || e.target.closest(".menu a, .menu button")) closeMenus();
  });
  document.addEventListener("keydown", (e) => e.key === "Escape" && closeMenus());
  addEventListener("scroll", () => closeMenus(), { passive: true });

  /* 5. Command palette ----------------------------------------------------- */
  const palette = $("#palette");
  if (palette) {
    const input = $("#paletteInput", palette);
    const links = $$(".palette-results a", palette);
    const groups = $$(".palette-results .group", palette);
    const empty = $(".palette-results .empty", palette);
    let current = 0;

    const visible = () => links.filter((a) => !a.hidden);
    const select = (i) => {
      const list = visible();
      links.forEach((a) => a.removeAttribute("aria-selected"));
      if (!list.length) return;
      current = (i + list.length) % list.length;
      list[current].setAttribute("aria-selected", "true");
      list[current].scrollIntoView({ block: "nearest" });
    };
    const filter = () => {
      const q = input.value.trim().toLowerCase();
      links.forEach((a) => (a.hidden = q && !a.dataset.keywords.includes(q)));
      groups.forEach((g) => {
        let el = g.nextElementSibling;
        let any = false;
        while (el && el.tagName === "A") {
          if (!el.hidden) any = true;
          el = el.nextElementSibling;
        }
        g.hidden = !any;
      });
      empty.style.display = visible().length ? "none" : "block";
      select(0);
    };
    const open = () => {
      if (palette.open) return;
      input.value = "";
      filter();
      palette.showModal();
      input.focus();
    };

    $$("[data-palette-open]").forEach((b) => b.addEventListener("click", open));
    input.addEventListener("input", filter);
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); select(current + 1); }
      if (e.key === "ArrowUp") { e.preventDefault(); select(current - 1); }
      if (e.key === "Enter") {
        const target = visible()[current];
        if (target) location.href = target.href;
      }
    });
    palette.addEventListener("click", (e) => e.target === palette && palette.close());
    document.addEventListener("keydown", (e) => {
      const typing = /input|textarea|select/i.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
      if ((e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        open();
      }
    });
  }

  /* 6. Dialogs & drawers --------------------------------------------------- */
  // data-open="id" opens a <dialog>; the trigger's data-r-* attributes fill [data-field]
  $$("[data-open]").forEach((trigger) => {
    trigger.addEventListener("click", (e) => {
      // On a table row, checkboxes, links and buttons keep their own action
      if (trigger.tagName === "TR" && e.target.closest("input, a, button, label")) return;
      const dialog = $(`#${trigger.dataset.open}`);
      if (!dialog) return;
      const source = trigger.closest("[data-record]") || trigger;
      $$("[data-field]", dialog).forEach((f) => {
        const value = source.dataset[`r${f.dataset.field[0].toUpperCase()}${f.dataset.field.slice(1)}`];
        if (value != null) f.textContent = value;
      });
      dialog.showModal();
    });
    if (trigger.tagName === "TR") {
      trigger.tabIndex = 0;
      trigger.addEventListener("keydown", (e) => e.key === "Enter" && trigger.click());
    }
  });

  $$("dialog").forEach((d) => {
    $$("[data-close]", d).forEach((b) => b.addEventListener("click", () => d.close()));
    d.addEventListener("click", (e) => e.target === d && d.close());
  });

  /* 7. Demo forms & toasts ------------------------------------------------ */
  function toast(message) {
    const host = $("#toasts");
    if (!host) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = '<span class="glyph"><svg class="icon" aria-hidden="true"><use href="#i-check"/></svg></span><span></span>';
    el.lastChild.textContent = message;
    host.appendChild(el);
    setTimeout(() => {
      el.classList.add("is-leaving");
      el.addEventListener("animationend", () => el.remove(), { once: true });
    }, 3000);
  }

  $$("form[data-demo]").forEach((form) => {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      toast(form.dataset.demo || "Saved");
      form.closest("dialog")?.close();
      if (form.dataset.go) setTimeout(() => (location.href = form.dataset.go), 650);
      else if (!form.hasAttribute("data-keep")) form.reset();
    });
  });

  $$("[data-toast]").forEach((b) => b.addEventListener("click", () => toast(b.dataset.toast)));
  $$("[data-toast-change]").forEach((f) => f.addEventListener("change", () => toast(f.dataset.toastChange)));

  /* 8. Tabs & segmented controls ------------------------------------------ */
  $$("[role='tablist']").forEach((list) => {
    const tabs = $$("[role='tab']", list);
    const show = (tab) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        const panel = $(`#${t.getAttribute("aria-controls")}`);
        if (panel) panel.hidden = !on;
      });
      list.dispatchEvent(new CustomEvent("pica:tab", { detail: tab.id, bubbles: true }));
    };
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => show(t));
      t.addEventListener("keydown", (e) => {
        const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!step) return;
        const next = tabs[(i + step + tabs.length) % tabs.length];
        next.focus();
        show(next);
      });
    });
  });

  $$(".seg[data-seg]").forEach((seg) => {
    seg.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      $$("button", seg).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      seg.dispatchEvent(new CustomEvent("pica:seg", { detail: b.dataset.value, bubbles: true }));
    });
  });

  /* 9. Tables -------------------------------------------------------------- */

  // On phones (≤ 48rem) each row of a table with four columns or more is shown
  // as a card (see "Tables on phones" in the stylesheet). The header labels are
  // copied onto the cells here; the first named column is the card title.
  $$("table.table:not(.cohort)").forEach((table) => {
    const heads = $$("thead th", table);
    if (heads.length < 4) return;
    const label = (th) => {
      const copy = th.cloneNode(true);
      copy.querySelectorAll(".sr-only").forEach((n) => n.remove());
      return copy.textContent.trim();
    };
    const labels = heads.map(label);
    const kinds = heads.map((th, i) => (labels[i] ? "" : th.querySelector("input") ? "check" : "action"));
    const primary = kinds.indexOf("");
    table.dataset.cards = "";
    $$("tbody tr", table).forEach((tr) => {
      [...tr.children].forEach((td, i) => {
        if (i === primary) td.dataset.cell = "primary";
        else if (kinds[i]) td.dataset.cell = kinds[i];
        else if (labels[i]) td.dataset.label = labels[i];
      });
    });
  });

  // Works on table rows (tbody tr) or on any items marked data-row (cards)
  $$("[data-grid]").forEach((grid) => {
    const body = $("tbody", grid) || $("[data-row]", grid)?.parentElement;
    if (!body) return;
    const rows = $$("[data-row]", grid).length ? $$("[data-row]", grid) : $$("tr", body);
    const search = $("[data-grid-search]", grid);
    const chips = $$("[data-filter]", grid);
    const counter = $("[data-grid-count]", grid);
    const empty = $(".empty", grid);
    const all = $("[data-select-all]", grid);
    const bulk = $("[data-bulk]", grid);
    const picked = $("[data-picked]", grid);
    let filter = "all";

    const q0 = new URLSearchParams(location.search).get("q");
    if (q0 && search) search.value = q0;

    const apply = () => {
      const q = (search?.value || "").trim().toLowerCase();
      let n = 0;
      rows.forEach((r) => {
        const show = (!q || r.textContent.toLowerCase().includes(q)) && (filter === "all" || (r.dataset.status || "").split(" ").includes(filter));
        r.hidden = !show;
        if (show) n++;
      });
      if (counter) counter.textContent = n;
      empty?.classList.toggle("is-visible", n === 0);
    };

    search?.addEventListener("input", apply);
    chips.forEach((c) =>
      c.addEventListener("click", () => {
        filter = c.dataset.filter;
        chips.forEach((x) => x.setAttribute("aria-pressed", String(x === c)));
        apply();
      })
    );

    $$("th[data-sort]", grid).forEach((th, _, heads) => {
      th.tabIndex = 0;
      th.insertAdjacentHTML("beforeend", '<span class="sort" aria-hidden="true">↕</span>');
      const sort = () => {
        const col = [...th.parentElement.children].indexOf(th);
        const asc = th.getAttribute("aria-sort") !== "ascending";
        heads.forEach((h) => {
          h.removeAttribute("aria-sort");
          h.querySelector(".sort").textContent = "↕";
        });
        th.setAttribute("aria-sort", asc ? "ascending" : "descending");
        th.querySelector(".sort").textContent = asc ? "↑" : "↓";
        const key = (r) => {
          const c = r.children[col];
          const v = c.dataset.v ?? c.textContent.trim();
          return th.dataset.sort === "num" ? parseFloat(String(v).replace(/[^0-9.-]/g, "")) || 0 : v.toLowerCase();
        };
        rows.sort((a, b) => (key(a) > key(b) ? 1 : key(a) < key(b) ? -1 : 0) * (asc ? 1 : -1)).forEach((r) => body.appendChild(r));
      };
      th.addEventListener("click", sort);
      th.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), sort()));
    });

    const boxes = () => $$("tbody input[type='checkbox']", grid);
    const syncPick = () => {
      const on = boxes().filter((b) => b.checked);
      boxes().forEach((b) => b.closest("tr")?.classList.toggle("is-selected", b.checked));
      if (picked) picked.textContent = on.length;
      if (bulk) bulk.hidden = !on.length;
      if (all) {
        all.checked = on.length > 0 && on.length === boxes().length;
        all.indeterminate = on.length > 0 && !all.checked;
      }
    };
    all?.addEventListener("change", () => {
      boxes().forEach((b) => !b.closest("tr").hidden && (b.checked = all.checked));
      syncPick();
    });
    body.addEventListener("change", syncPick);

    apply();
    syncPick();
  });

  $$(".pager").forEach((pager) => {
    const pages = $$("button[data-page]", pager);
    const prev = $("[data-prev]", pager);
    const next = $("[data-next]", pager);
    const go = (i) => {
      pages.forEach((p, j) => (j === i ? p.setAttribute("aria-current", "page") : p.removeAttribute("aria-current")));
      if (prev) prev.disabled = i === 0;
      if (next) next.disabled = i === pages.length - 1;
    };
    const at = () => pages.findIndex((p) => p.hasAttribute("aria-current"));
    pages.forEach((p, i) => p.addEventListener("click", () => go(i)));
    prev?.addEventListener("click", () => go(Math.max(0, at() - 1)));
    next?.addEventListener("click", () => go(Math.min(pages.length - 1, at() + 1)));
  });

  /* 10. File drop, one-time code, misc ------------------------------------- */
  $$(".dropzone").forEach((zone) => {
    const input = $("input[type='file']", zone);
    const list = $(`#${zone.dataset.list}`);
    const show = (files) => {
      if (!list || !files.length) return;
      [...files].forEach((f) => {
        const li = document.createElement("li");
        li.innerHTML = '<span class="file-ext"></span><span class="grow"><strong></strong></span><span class="num t-xs t-3"></span>';
        li.querySelector(".file-ext").textContent = (f.name.split(".").pop() || "file").slice(0, 4);
        li.querySelector("strong").textContent = f.name;
        li.lastChild.textContent = `${Math.max(1, Math.round(f.size / 1024))} KB`;
        list.appendChild(li);
      });
      toast(`${files.length} file${files.length > 1 ? "s" : ""} ready to upload`);
    };
    input?.addEventListener("change", () => show(input.files));
    ["dragenter", "dragover"].forEach((t) => zone.addEventListener(t, (e) => { e.preventDefault(); zone.classList.add("is-over"); }));
    ["dragleave", "drop"].forEach((t) => zone.addEventListener(t, (e) => { e.preventDefault(); zone.classList.remove("is-over"); }));
    zone.addEventListener("drop", (e) => show(e.dataTransfer.files));
  });

  // data-focus="id" moves the focus to a field (e.g. the reply box)
  $$("[data-focus]").forEach((b) => b.addEventListener("click", () => $(`#${b.dataset.focus}`)?.focus()));

  $$(".otp").forEach((otp) => {
    const cells = $$("input", otp);
    cells.forEach((c, i) => {
      c.addEventListener("input", () => {
        c.value = c.value.replace(/\D/g, "").slice(-1);
        if (c.value && cells[i + 1]) cells[i + 1].focus();
      });
      c.addEventListener("keydown", (e) => e.key === "Backspace" && !c.value && cells[i - 1]?.focus());
      c.addEventListener("paste", (e) => {
        const digits = (e.clipboardData.getData("text").match(/\d/g) || []).slice(0, cells.length);
        if (!digits.length) return;
        e.preventDefault();
        digits.forEach((d, j) => (cells[j].value = d));
        cells[Math.min(digits.length, cells.length - 1)].focus();
      });
    });
  });

  $$("[data-reveal]").forEach((b) =>
    b.addEventListener("click", () => {
      const input = $(`#${b.getAttribute("aria-controls")}`);
      if (!input) return;
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      b.setAttribute("aria-pressed", String(show));
    })
  );

  $$("[data-copy]").forEach((b) =>
    b.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(b.dataset.copy);
      } catch (e) { /* clipboard unavailable */ }
      toast("Copied to clipboard");
    })
  );

  // To-do lists: keep the "done" counter in sync with the checkboxes
  $$("[data-todo]").forEach((list) => {
    const out = $(`#${list.dataset.todo}`);
    const sync = () => {
      const boxes = $$("input[type='checkbox']", list);
      if (out) out.textContent = `${boxes.filter((b) => b.checked).length} of ${boxes.length} done`;
    };
    list.addEventListener("change", sync);
    sync();
  });

  // Notifications: mark everything as read
  $$("[data-mark-read]").forEach((b) =>
    b.addEventListener("click", () => {
      $$(".unread-dot, .topbar .dot").forEach((d) => d.remove());
      $$("[data-status~='unread']").forEach((r) => (r.dataset.status = r.dataset.status.replace("unread", "read")));
      toast("All notifications marked as read");
    })
  );

  // In-page section navigation (settings): highlight the clicked link
  $$(".pane-nav a[href^='#']").forEach((a, _, all) =>
    a.addEventListener("click", () => all.forEach((x) => x.setAttribute("aria-current", String(x === a))))
  );

  // A second button elsewhere in the page can drive the sidebar toggle
  $$("[data-sidebar-toggle-proxy]").forEach((b) => b.addEventListener("click", () => $("[data-sidebar-toggle]")?.click()));

  // FAQ: filter questions as you type
  const faq = $("[data-faq-search]");
  if (faq) {
    faq.addEventListener("input", () => {
      const q = faq.value.trim().toLowerCase();
      let n = 0;
      $$("#faqList .acc").forEach((d) => {
        const show = !q || d.textContent.toLowerCase().includes(q);
        d.hidden = !show;
        if (show) { n++; if (q) d.open = true; }
      });
      $$("#faqList section").forEach((sec) => (sec.hidden = !$$(".acc", sec).some((d) => !d.hidden)));
      $("[data-faq-empty]")?.classList.toggle("is-visible", n === 0);
    });
  }

  // Dismissible alerts and toggle chips (demo filters without a table)
  $$("[data-dismiss]").forEach((b) => b.addEventListener("click", () => b.closest(".alert")?.remove()));
  $$("[data-seg-chips]").forEach((group) =>
    group.addEventListener("click", (e) => {
      const c = e.target.closest(".chip");
      if (!c) return;
      $$(".chip", group).forEach((x) => x.setAttribute("aria-pressed", String(x === c)));
    })
  );

  $$("[data-reload]").forEach((b) => b.addEventListener("click", () => location.reload()));

  $$("[data-print]").forEach((b) => b.addEventListener("click", () => window.print()));

  // Current year in the footer (not the yearly prices, which also use data-year)
  $$("[data-year]:not([data-month])").forEach((el) => (el.textContent = new Date().getFullYear()));

  window.Pica = { toast };
})();
