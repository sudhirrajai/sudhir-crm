/* ==========================================================================
   Pica — dashboards (demo data)
   Every chart below only expects arrays of numbers: replace the generated
   demo series with the results of your API calls.
   ========================================================================== */

(() => {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  const int = new Intl.NumberFormat("en-US");
  const short = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

  // Seeded random numbers, so the demo data is the same on every load
  function seeded(seed) {
    let s = seed;
    return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  }

  // Demo series: a trend with a weekly rhythm and light noise. The noise is
  // smoothed over three points so the curves read like real traffic, not static.
  function series(n, base, growth, seed, weekly = 0.08) {
    const rnd = seeded(seed);
    const noise = Array.from({ length: n + 2 }, () => 0.95 + rnd() * 0.1);
    return Array.from({ length: n }, (_, i) => {
      const week = 1 - weekly * (i % 7 >= 5 ? 1 : 0);
      const wobble = (noise[i] + noise[i + 1] + noise[i + 2]) / 3;
      return Math.round(base * (1 + (growth * i) / n) * week * wobble);
    });
  }

  function dayLabels(n) {
    const out = [];
    const titles = [];
    const today = new Date();
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      out.push(d.toLocaleDateString("en-US", { month: "short", day: "numeric" }));
      titles.push(d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }));
    }
    return { labels: out, titles };
  }

  function monthLabels() {
    const out = [];
    const today = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
      out.push(d.toLocaleDateString("en-US", { month: "short" }));
    }
    return { labels: out, titles: out };
  }

  /* Analytics dashboard --------------------------------------------------- */
  if ($("#trafficChart")) {
    const ranges = {
      7: { kpi: ["68.2K", "98.4K", "3.91%", "$21,940"] },
      30: { kpi: ["284.6K", "412.9K", "3.82%", "$86,420"] },
      90: { kpi: ["812.3K", "1.19M", "3.74%", "$241,800"] },
      365: { kpi: ["3.21M", "4.62M", "3.69%", "$948,300"] },
    };
    const build = (days) => {
      if (days === 365) {
        const { labels, titles } = monthLabels();
        return { labels, titles, now: series(12, 240000, 0.35, 11, 0), before: series(12, 210000, 0.22, 29, 0) };
      }
      const { labels, titles } = dayLabels(days);
      return { labels, titles, now: series(days, 8600, 0.18, days + 3), before: series(days, 7900, 0.08, days + 17) };
    };

    const first = build(30);
    const traffic = Plot.line("#trafficChart", {
      labels: first.labels,
      titles: first.titles,
      series: [
        { name: "This period", values: first.now, tone: "ink", fill: true },
        { name: "Previous period", values: first.before, tone: "mid", dashed: true, width: 1.5 },
      ],
      format: (v) => int.format(v),
    });

    $("#range")?.addEventListener("pica:seg", (e) => {
      const days = Number(e.detail);
      const d = build(days);
      traffic.update({
        labels: d.labels,
        titles: d.titles,
        series: [
          { name: "This period", values: d.now, tone: "ink", fill: true },
          { name: "Previous period", values: d.before, tone: "mid", dashed: true, width: 1.5 },
        ],
      });
      ["visitors", "sessions", "conversion", "revenue"].forEach((k, i) => {
        const el = document.querySelector(`[data-kpi="${k}"]`);
        if (el) el.textContent = ranges[days].kpi[i];
      });
      document.querySelectorAll(".kpi-foot").forEach((f) => {
        const note = f.querySelector(".kpi-note");
        if (!note) return;
        note.textContent = days === 365 ? "vs previous 12 months" : `vs previous ${days} days`;
      });
    });

    Plot.donut("#sourcesChart", {
      items: [
        { label: "Organic search", value: 157730, tone: "ink" },
        { label: "Direct", value: 101570, tone: "mid" },
        { label: "Social", value: 69780, tone: "blue" },
        { label: "Email", value: 48720, tone: "pink" },
        { label: "Referral", value: 35100, tone: "soft" },
      ],
      format: (v) => short.format(v),
    });

    // Heatmap: 7 days × 12 two-hour slots, busiest on weekday afternoons
    const heat = $("#heatmap");
    if (heat) {
      const rnd = seeded(7);
      const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
      const slots = ["00", "02", "04", "06", "08", "10", "12", "14", "16", "18", "20", "22"];
      let cells = "<b></b>" + slots.map((s) => `<b class="heat-hour">${s}</b>`).join("");
      days.forEach((day, d) => {
        cells += `<b>${day}</b>`;
        slots.forEach((_, h) => {
          const workday = d < 5 ? 1 : 0.45;
          const curve = Math.max(0.05, Math.sin(((h - 2.5) / 12) * Math.PI));
          const level = Math.round(Math.min(100, curve * workday * 100 * (0.75 + rnd() * 0.35)));
          const visits = Math.round(level * 42 + 80);
          cells += `<span style="--l: ${level}" title="${day} ${slots[h]}:00 — ${int.format(visits)} sessions"></span>`;
        });
      });
      heat.innerHTML = cells;
    }

    // Realtime: users per minute, refreshed every 3 seconds
    const liveValues = series(30, 40, 0.1, 5, 0);
    const live = Plot.bars("#liveChart", {
      labels: liveValues.map((_, i) => `${30 - i} min ago`),
      series: [{ name: "Active users", values: liveValues, tone: "mid" }],
      axis: false,
      dense: true,
      highlight: liveValues.length - 1,
      highlightTone: "ink",
    });
    const liveCount = $("#liveCount");
    const rnd = seeded(99);
    setInterval(() => {
      if (document.hidden) return;
      liveValues.shift();
      liveValues.push(Math.round(36 + rnd() * 14));
      live.options.series[0].values = liveValues;
      live.render();
      if (liveCount) liveCount.textContent = int.format(1240 + Math.round(rnd() * 90));
    }, 3000);
  }


  const months = () => monthLabels().labels;

  /* eCommerce dashboard --------------------------------------------------- */
  if ($("#channelChart")) {
    Plot.bars("#channelChart", {
      labels: months(),
      stacked: true,
      series: [
        { name: "Online store", values: series(12, 52000, 0.45, 41, 0), tone: "ink" },
        { name: "Marketplaces", values: series(12, 26000, 0.3, 43, 0), tone: "mid" },
        { name: "Studio counter", values: series(12, 9000, 0.2, 47, 0), tone: "blue" },
      ],
      format: (v) => money.format(v),
    });
    Plot.donut("#categoryChart", {
      items: [
        { label: "Lighting", value: 31, tone: "ink" },
        { label: "Bags", value: 22, tone: "mid" },
        { label: "Kitchen", value: 17, tone: "blue" },
        { label: "Paper", value: 14, tone: "pink" },
        { label: "Workspace & other", value: 16, tone: "soft" },
      ],
      format: (v) => `${v}%`,
    });
  }

  /* CRM dashboard --------------------------------------------------------- */
  if ($("#wonChart")) {
    Plot.line("#wonChart", {
      labels: months(),
      series: [
        { name: "Won", values: series(12, 96000, 0.6, 53, 0), tone: "ink", fill: true },
        { name: "Target", values: [100, 104, 108, 112, 116, 120, 124, 128, 132, 136, 140, 145].map((v) => v * 1000), tone: "blue", dashed: true, width: 1.5 },
      ],
      format: (v) => money.format(v),
    });
    Plot.donut("#leadChart", {
      items: [
        { label: "Website", value: 118, tone: "ink" },
        { label: "Referrals", value: 74, tone: "blue" },
        { label: "Events", value: 63, tone: "mid" },
        { label: "Outbound", value: 57, tone: "pink" },
      ],
    });
  }

  /* Projects dashboard ---------------------------------------------------- */
  if ($("#taskStatusChart")) {
    Plot.donut("#taskStatusChart", {
      items: [
        { label: "To do", value: 96, tone: "soft" },
        { label: "In progress", value: 84, tone: "blue" },
        { label: "In review", value: 23, tone: "pink" },
        { label: "Done", value: 138, tone: "ink" },
      ],
    });
    Plot.bars("#workloadChart", {
      labels: ["Elin", "Iris", "Tomas", "Aiko", "Rafael", "Hana", "David"],
      series: [
        { name: "Planned", values: [36, 40, 32, 38, 30, 40, 24], tone: "soft" },
        { name: "Logged", values: [34, 44, 29, 37, 31, 46, 20], tone: "ink" },
      ],
      format: (v) => `${v} h`,
      axisFormat: (v) => `${v}h`,
    });
    const ideal = Array.from({ length: 11 }, (_, i) => Math.round(80 - i * 8));
    Plot.line("#burnChart", {
      labels: ["D1", "D2", "D3", "D4", "D5", "D6", "D7", "D8", "D9", "D10", "D11"],
      smooth: false,
      series: [
        { name: "Ideal", values: ideal, tone: "mid", dashed: true, width: 1.5 },
        { name: "Actual", values: [80, 78, 71, 66, 64, 55, 49, 46, 38, 33, 27], tone: "ink", fill: true },
      ],
      format: (v) => `${v} pts`,
    });
  }

  /* SaaS dashboard -------------------------------------------------------- */
  if ($("#mrrChart")) {
    Plot.bars("#mrrChart", {
      labels: months(),
      series: [
        { name: "New", values: series(12, 6200, 0.4, 61, 0), tone: "ink" },
        { name: "Expansion", values: series(12, 2400, 0.5, 67, 0), tone: "blue" },
        { name: "Churned", values: series(12, 1900, -0.2, 71, 0).map((v) => -v), tone: "pink" },
      ],
      format: (v) => money.format(v),
    });
    Plot.donut("#planChart", {
      items: [
        { label: "Business", value: 92400, tone: "ink" },
        { label: "Team", value: 63100, tone: "mid" },
        { label: "Enterprise", value: 41000, tone: "blue" },
        { label: "Starter", value: 18300, tone: "soft" },
      ],
      format: (v) => money.format(v),
    });
    // Cohort table: retention decays month after month, newer cohorts have fewer columns
    const body = $("#cohort tbody");
    if (body) {
      const rnd = seeded(13);
      const today = new Date();
      let rows = "";
      for (let c = 0; c < 7; c++) {
        const d = new Date(today.getFullYear(), today.getMonth() - 6 + c, 1);
        const users = Math.round(380 + rnd() * 160);
        let cells = "";
        let keep = 100;
        for (let m = 0; m < 7; m++) {
          if (m > 6 - c) { cells += "<td></td>"; continue; }
          if (m > 0) keep = Math.max(52, keep - (m === 1 ? 14 + rnd() * 6 : 3 + rnd() * 4));
          cells += `<td><span class="cell${keep >= 72 ? " is-dark" : ""}" style="--l: ${Math.round(keep)}">${Math.round(keep)}%</span></td>`;
        }
        rows += `<tr><th scope="row">${d.toLocaleDateString("en-US", { month: "short", year: "numeric" })}</th><td class="num">${users}</td>${cells}</tr>`;
      }
      body.innerHTML = rows;
    }
  }

  /* Marketing dashboard --------------------------------------------------- */
  if ($("#channelPerfChart")) {
    Plot.bars("#channelPerfChart", {
      labels: ["Search", "Social", "Display", "Email", "Content", "Events", "Affiliates"],
      series: [
        { name: "Spend", values: [12800, 9720, 6480, 1200, 3040, 1760, 2400], tone: "soft" },
        { name: "Revenue", values: [53760, 34990, 4540, 6820, 15500, 4220, 7900], tone: "ink" },
      ],
      format: (v) => money.format(v),
    });
  }

  window.PicaDemo = { seeded, series, dayLabels, monthLabels, money, int, short };
})();
