/* ==========================================================================
   Pica — page behaviours (product, project, pricing, wizard, icons, charts)
   ========================================================================== */

(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const toast = (m) => window.Pica?.toast(m);

  /* Product: gallery, finish, quantity, weekly sales ---------------------- */
  const thumbs = $("#thumbs");
  if (thumbs) {
    const main = $("#mainArt");
    thumbs.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      $$("button", thumbs).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      main.className = `art art--${b.dataset.art}`;
    });
  }

  const swatches = $("#swatches");
  if (swatches) {
    swatches.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      $$("button", swatches).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      $("#finishName").textContent = b.dataset.name;
    });
  }

  $$("[data-qty]").forEach((q) => {
    const input = $("input", q);
    q.addEventListener("click", (e) => {
      const b = e.target.closest("[data-step]");
      if (!b) return;
      const v = Math.min(Number(input.max) || 99, Math.max(Number(input.min) || 1, (Number(input.value) || 1) + Number(b.dataset.step)));
      input.value = v;
    });
  });

  if ($("#productSales") && window.Plot) {
    Plot.bars("#productSales", {
      labels: Array.from({ length: 12 }, (_, i) => `W${i + 1}`),
      series: [{ name: "Units", values: [28, 31, 26, 34, 38, 33, 41, 37, 44, 39, 47, 52], tone: "ink" }],
      axis: false,
      dense: true,
    });
  }

  /* Project: burn-up ------------------------------------------------------ */
  if ($("#burnupChart") && window.Plot) {
    const weeks = Array.from({ length: 13 }, (_, i) => `W${i + 1}`);
    Plot.line("#burnupChart", {
      labels: weeks,
      smooth: false,
      series: [
        { name: "Scope", values: [80, 82, 86, 92, 96, 100, 104, 108, 112, 114, 116, 118, 118], tone: "mid", width: 1.5 },
        { name: "Completed", values: [0, 4, 9, 13, 18, 22, 27, 31, 38, 44, 49, 53, 57], tone: "ink", fill: true },
      ],
      format: (v) => `${v} tasks`,
    });
  }

  /* Pricing: monthly or yearly prices -------------------------------------- */
  const billing = $("#billingSwitch");
  if (billing) {
    billing.addEventListener("pica:seg", (e) => {
      const yearly = e.detail === "year";
      $$("[data-month]").forEach((el) => (el.textContent = yearly ? el.dataset.year : el.dataset.month));
      $$("[data-period]").forEach((el) => (el.textContent = yearly ? "/ month, billed yearly" : "/ month"));
    });
  }

  /* Wizard: steps with validation ------------------------------------------ */
  const wizard = $("#wizard");
  if (wizard) {
    const panels = $$("[data-step-panel]", wizard);
    const steps = $$("#wizardSteps li");
    const back = $("[data-wizard-back]", wizard);
    const next = $("[data-wizard-next]", wizard);
    let at = 0;
    const show = (i) => {
      at = i;
      panels.forEach((p, j) => (p.hidden = j !== i));
      steps.forEach((s, j) => {
        s.classList.toggle("is-done", j < i);
        if (j === i) s.setAttribute("aria-current", "step");
        else s.removeAttribute("aria-current");
      });
      back.disabled = i === 0;
      next.textContent = i === panels.length - 1 ? "Create workspace" : "Continue";
      if (i === panels.length - 1) {
        // Summary: copy the answers into the review panel
        $$("[data-summary]", wizard).forEach((el) => {
          const field = $(`#${el.dataset.summary}`);
          el.textContent = field?.type === "checkbox" ? (field.checked ? "Yes" : "No") : field?.value || "—";
        });
      }
      panels[i].querySelector("input, select, textarea")?.focus();
    };
    next.addEventListener("click", () => {
      const fields = $$("input, select, textarea", panels[at]);
      if (!fields.every((f) => f.reportValidity())) return;
      if (at < panels.length - 1) show(at + 1);
      else {
        toast("Workspace created");
        setTimeout(() => (location.href = "index.html"), 700);
      }
    });
    back.addEventListener("click", () => at > 0 && show(at - 1));
    show(0);
  }

  /* Icons page: click to copy the snippet ---------------------------------- */
  $$("[data-icon]").forEach((b) =>
    b.addEventListener("click", async () => {
      const snippet = `<svg class="icon" aria-hidden="true"><use href="#i-${b.dataset.icon}"/></svg>`;
      try { await navigator.clipboard.writeText(snippet); } catch (e) { /* clipboard unavailable */ }
      toast(`Copied #i-${b.dataset.icon}`);
    })
  );
  const iconSearch = $("#iconSearch");
  iconSearch?.addEventListener("input", () => {
    const q = iconSearch.value.trim().toLowerCase();
    $$("[data-icon]").forEach((b) => (b.hidden = q && !b.dataset.icon.includes(q)));
  });


  /* Widgets and charts pages: demo charts ---------------------------------- */
  const P = window.Plot;
  const demo = (n, base, spread, seed) => {
    let x = seed;
    return Array.from({ length: n }, (_, i) => {
      x = (x * 16807) % 2147483647;
      return Math.round(base + spread * Math.sin(i / 2.2) + (x / 2147483647) * spread * 0.8 + i * spread * 0.08);
    });
  };
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  if (P) {
    if ($("#wBars")) {
      P.bars("#wBars", { labels: days, series: [{ name: "This week", values: [820, 940, 1010, 980, 1120, 610, 540], tone: "ink" }, { name: "Last week", values: [760, 880, 900, 1040, 990, 580, 500], tone: "soft" }] });
      P.line("#wLine", { labels: Array.from({ length: 30 }, (_, i) => `Day ${i + 1}`), series: [{ name: "Active users", values: demo(30, 2400, 300, 7), tone: "blue", fill: true }], zeroBase: false });
    }
    if ($("#cLine")) {
      P.line("#cLine", { labels: months, series: [{ name: "This year", values: demo(12, 4200, 900, 3), tone: "ink", fill: true }, { name: "Last year", values: demo(12, 3600, 700, 9), tone: "mid", dashed: true, width: 1.5 }] });
      P.line("#cMulti", { labels: months, series: [{ name: "Web", values: demo(12, 5200, 600, 4), tone: "ink" }, { name: "iOS", values: demo(12, 3400, 500, 8), tone: "blue" }, { name: "Android", values: demo(12, 2600, 400, 12), tone: "pink" }] });
      P.bars("#cBars", { labels: days, series: [{ name: "Signups", values: [42, 51, 47, 63, 58, 31, 28], tone: "soft" }], highlight: 3, highlightTone: "ink" });
      P.bars("#cStack", { labels: months.slice(6), stacked: true, series: [{ name: "New", values: [32, 38, 41, 45, 52, 58], tone: "ink" }, { name: "Returning", values: [22, 24, 27, 26, 31, 33], tone: "blue" }, { name: "Reactivated", values: [6, 8, 7, 9, 11, 10], tone: "soft" }] });
      P.bars("#cNeg", { labels: months.slice(6), series: [{ name: "Net change", values: [12, -4, 18, 9, -7, 21], tone: "ink" }] });
      P.donut("#cDonut", { items: [{ label: "Desktop", value: 64, tone: "ink" }, { label: "Mobile", value: 29, tone: "blue" }, { label: "Tablet", value: 7, tone: "soft" }], format: (v) => `${v}%` });
      P.line("#cAccent", { labels: days, series: [{ name: "Orders", values: [120, 160, 140, 190, 210, 150, 230], tone: "ink", fill: true }] });
    }
  }

  // Time zones widget: local times, refreshed every minute
  const zones = $$("[data-zone]");
  if (zones.length) {
    const tick = () => zones.forEach((z) => (z.textContent = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: z.dataset.zone })));
    tick();
    setInterval(tick, 30000);
  }

  /* Range sliders show their value ----------------------------------------- */
  $$("input[type='range'][data-out]").forEach((r) => {
    const out = $(`#${r.dataset.out}`);
    const sync = () => {
      const pct = ((r.value - r.min) / (r.max - r.min)) * 100;
      r.style.setProperty("--fill", `${pct}%`);
      if (out) out.textContent = r.dataset.unit ? `${r.value}${r.dataset.unit}` : r.value;
    };
    r.addEventListener("input", sync);
    sync();
  });
})();
