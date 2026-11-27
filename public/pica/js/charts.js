/* ==========================================================================
   Pica — SVG charts (no dependencies)
   API: Plot.line / Plot.bars / Plot.donut / Plot.spark
   Colors come from the --chart-* CSS variables of the chart's own element,
   so charts follow light and dark mode and the ink cards automatically.
   ========================================================================== */

(() => {
  "use strict";

  const SVG = "http://www.w3.org/2000/svg";
  const TONES = {
    ink: "--chart-ink", mid: "--chart-mid", soft: "--chart-soft",
    blue: "--chart-blue", pink: "--chart-pink", yellow: "--chart-yellow",
  };
  const instances = new Set();

  const token = (name, el = document.documentElement) => getComputedStyle(el).getPropertyValue(name).trim();

  function node(tag, attrs, parent) {
    const el = document.createElementNS(SVG, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  }

  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const short = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
  const fmtDefault = (v) => short.format(v);
  const uid = () => Math.random().toString(36).slice(2, 8);

  /* "Nice" axis step, with support for negative values */
  function ticks(min, max, count = 4) {
    const span = max - min || Math.abs(max) || 1;
    const raw = span / count;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const r = raw / mag;
    const step = (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * mag;
    const lo = Math.floor(min / step) * step;
    const hi = Math.ceil(max / step) * step;
    const list = [];
    for (let v = lo; v <= hi + step / 2; v += step) list.push(Math.round(v * 1e6) / 1e6);
    return { lo, hi, list };
  }

  /* Ink tooltip */
  function tip(host) {
    const el = document.createElement("div");
    el.className = "plot-tip";
    el.setAttribute("aria-hidden", "true");
    host.appendChild(el);
    return {
      show(html, x, y) {
        el.innerHTML = html;
        el.classList.add("is-on");
        const w = el.offsetWidth;
        const h = el.offsetHeight;
        // Above the hovered point, centered on it and kept inside the chart's
        // width, so it never hides the neighbouring bars or points. It may rise
        // over the card header; only when that is not enough does it go aside.
        let left = Math.min(Math.max(0, x - w / 2), Math.max(0, host.clientWidth - w));
        let top = y - h - 12;
        if (top < -h) {
          left = x + 14 + w > host.clientWidth ? x - w - 14 : x + 14;
          top = Math.max(-8, y - h / 2);
        }
        el.style.left = `${Math.max(0, left)}px`;
        el.style.top = `${top}px`;
      },
      hide() {
        el.classList.remove("is-on");
      },
    };
  }

  const row = (label, value, color) =>
    `<div class="tip-row">${color ? `<span class="key" style="--k:${color}"></span>` : ""}<span>${label}</span><b>${value}</b></div>`;

  function create(target, options, draw) {
    const host = typeof target === "string" ? document.querySelector(target) : target;
    if (!host) return null;
    const api = {
      options,
      fresh: true,
      render() {
        host.querySelectorAll(":scope > svg, :scope > .plot-tip").forEach((n) => n.remove());
        const w = host.clientWidth;
        const h = host.clientHeight;
        if (!w || !h) return;
        const svg = node("svg", { viewBox: `0 0 ${w} ${h}`, "aria-hidden": "true" });
        host.prepend(svg);
        const tone = (t) => token(TONES[t] || t, host);
        draw({ svg, w, h, o: api.options, tip: tip(host), tone, css: (n) => token(n, host), animate: api.fresh && !calm.matches });
        api.fresh = false;
      },
      update(next) {
        api.options = { ...api.options, ...next };
        api.fresh = true;
        api.render();
      },
    };
    let raf;
    new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(api.render);
    }).observe(host);
    instances.add(api);
    api.render();
    return api;
  }

  document.addEventListener("pica:theme", () => instances.forEach((i) => i.render()));

  function axisY(svg, { t, top, left, right, w, ih, fmt, css }) {
    const y = (v) => top + ih - ((v - t.lo) / (t.hi - t.lo)) * ih;
    t.list.forEach((v) => {
      node("line", {
        x1: left, x2: w - right, y1: y(v), y2: y(v),
        stroke: css("--chart-grid"), "stroke-width": 1,
      }, svg);
      const label = node("text", { x: left - 10, y: y(v) + 4, "text-anchor": "end" }, svg);
      label.textContent = fmt(v);
    });
    return y;
  }

  function axisX(svg, labels, x, y, width) {
    const room = Math.max(2, Math.floor(width / 52));
    const every = Math.ceil(labels.length / room);
    labels.forEach((text, i) => {
      if (i % every) return;
      const t = node("text", { x: x(i), y, "text-anchor": "middle" }, svg);
      t.textContent = text;
    });
  }

  /* Smooth path through points (monotone-ish cubic) */
  function curve(pts) {
    if (pts.length < 3) return pts.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join("");
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const mx = (x1 - x0) / 2;
      d += `C${x0 + mx},${y0} ${x1 - mx},${y1} ${x1},${y1}`;
    }
    return d;
  }

  /* ------------------------------------------------------------------------
     Lines / areas
     { labels, series: [{ name, values, tone, fill, dashed }], smooth,
       format, axisFormat, titles, zeroBase }
     ------------------------------------------------------------------------ */
  function line(target, options) {
    return create(target, options, ({ svg, w, h, o, tip: t, tone, css, animate }) => {
      const fmt = o.format || fmtDefault;
      const m = { top: 12, right: 8, bottom: 26, left: 46 };
      const iw = w - m.left - m.right;
      const ih = h - m.top - m.bottom;
      const all = o.series.flatMap((s) => s.values);
      // zeroBase: false tightens the axis around the values
      const floor = o.zeroBase === false ? Math.min(...all) - (Math.max(...all) - Math.min(...all)) * 0.2 : Math.min(0, ...all);
      const tk = ticks(floor, Math.max(...all));
      const y = axisY(svg, { t: tk, top: m.top, left: m.left, right: m.right, w, ih, fmt: o.axisFormat || fmtDefault, css });
      const n = o.labels.length;
      const x = (i) => m.left + (iw * i) / Math.max(1, n - 1);
      const path = (pts) => (o.smooth === false ? pts.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join("") : curve(pts));

      const defs = node("defs", {}, svg);
      o.series.forEach((s) => {
        const color = tone(s.tone || "ink");
        const pts = s.values.map((v, i) => [x(i), y(v)]);
        const d = path(pts);
        if (s.fill) {
          const id = `f-${uid()}`;
          const g = node("linearGradient", { id, x1: 0, x2: 0, y1: 0, y2: 1 }, defs);
          node("stop", { offset: "0%", "stop-color": color, "stop-opacity": 0.16 }, g);
          node("stop", { offset: "100%", "stop-color": color, "stop-opacity": 0 }, g);
          const base = y(Math.max(0, tk.lo));
          node("path", { d: `${d}L${x(n - 1)},${base}L${x(0)},${base}Z`, fill: `url(#${id})` }, svg);
        }
        const p = node("path", {
          d, fill: "none", stroke: color, "stroke-width": s.width || 2,
          "stroke-linejoin": "round", "stroke-linecap": "round",
          "stroke-dasharray": s.dashed ? "4 5" : "none",
        }, svg);
        if (animate && !s.dashed) {
          const len = p.getTotalLength();
          p.animate([{ strokeDasharray: len, strokeDashoffset: len }, { strokeDasharray: len, strokeDashoffset: 0 }], {
            duration: 900, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
          });
        }
      });

      axisX(svg, o.labels, x, h - 6, iw);

      const guide = node("line", { y1: m.top, y2: m.top + ih, stroke: css("--chart-axis"), "stroke-dasharray": "2 3", opacity: 0 }, svg);
      const dots = o.series.map((s) => node("circle", { r: 4, fill: tone(s.tone || "ink"), stroke: css("--chart-surface"), "stroke-width": 2, opacity: 0 }, svg));
      const hit = node("rect", { class: "hit", x: m.left, y: m.top, width: iw, height: ih }, svg);
      hit.addEventListener("mousemove", (e) => {
        const box = svg.getBoundingClientRect();
        const px = ((e.clientX - box.left) / box.width) * w;
        const i = Math.max(0, Math.min(n - 1, Math.round(((px - m.left) / iw) * (n - 1))));
        guide.setAttribute("x1", x(i));
        guide.setAttribute("x2", x(i));
        guide.setAttribute("opacity", 1);
        dots.forEach((d, si) => {
          d.setAttribute("cx", x(i));
          d.setAttribute("cy", y(o.series[si].values[i]));
          d.setAttribute("opacity", 1);
        });
        const html = o.series.map((s) => row(s.name, fmt(s.values[i]), tone(s.tone || "ink"))).join("");
        t.show(`<div class="tip-title">${(o.titles || o.labels)[i]}</div>${html}`, x(i), y(Math.max(...o.series.map((s) => s.values[i]))));
      });
      hit.addEventListener("mouseleave", () => {
        guide.setAttribute("opacity", 0);
        dots.forEach((d) => d.setAttribute("opacity", 0));
        t.hide();
      });
    });
  }

  /* ------------------------------------------------------------------------
     Bars: grouped (default) or stacked, negative values allowed
     { labels, series: [{ name, values, tone }], stacked, highlight, format,
       titles, axis: false }
     ------------------------------------------------------------------------ */
  function bars(target, options) {
    return create(target, options, ({ svg, w, h, o, tip: t, tone, css, animate }) => {
      const fmt = o.format || fmtDefault;
      const noAxis = o.axis === false;
      const m = noAxis ? { top: 4, right: 0, bottom: 0, left: 0 } : { top: 12, right: 4, bottom: 26, left: 46 };
      const iw = w - m.left - m.right;
      const ih = h - m.top - m.bottom;
      const n = o.labels.length;
      const totals = o.labels.map((_, i) => o.series.reduce((a, s) => a + Math.max(0, s.values[i]), 0));
      const all = o.stacked ? totals : o.series.flatMap((s) => s.values);
      const tk = ticks(Math.min(0, ...all), Math.max(0, ...all));
      const y = noAxis
        ? (v) => m.top + ih - ((v - tk.lo) / (tk.hi - tk.lo)) * ih
        : axisY(svg, { t: tk, top: m.top, left: m.left, right: m.right, w, ih, fmt: o.axisFormat || fmtDefault, css });
      const band = iw / n;
      const k = o.stacked ? 1 : o.series.length;
      const groupW = Math.min(band * (o.dense ? 0.78 : 0.62), 22 * k + 4);
      const barW = (groupW - (k - 1) * 3) / k;
      const cx = (i) => m.left + band * i + band / 2;
      const zero = y(0);
      const radius = Math.min(5, barW / 2);

      o.labels.forEach((_, i) => {
        let acc = 0;
        o.series.forEach((s, si) => {
          const v = s.values[i];
          const bx = o.stacked ? cx(i) - groupW / 2 : cx(i) - groupW / 2 + si * (barW + 3);
          const from = o.stacked ? acc : 0;
          const to = o.stacked ? acc + v : v;
          acc = o.stacked ? to : acc;
          const top = Math.min(y(to), y(from));
          const height = Math.max(1, Math.abs(y(to) - y(from)) - (o.stacked && si ? 2 : 0));
          const isHi = o.highlight === i;
          const color = isHi && si === 0 && o.highlightTone ? tone(o.highlightTone) : tone(s.tone || "ink");
          const rect = node("rect", {
            x: bx, y: top, width: barW, height, rx: radius,
            fill: color, opacity: o.highlight != null && !isHi && !o.stacked ? 0.88 : 1,
          }, svg);
          if (animate) {
            rect.style.transformBox = "fill-box";
            rect.style.transformOrigin = v < 0 ? "50% 0" : "50% 100%";
            rect.animate([{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], {
              duration: 600, delay: i * 22, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "backwards",
            });
          }
        });
      });

      if (!noAxis) axisX(svg, o.labels, cx, h - 6, iw);

      o.labels.forEach((_, i) => {
        const hit = node("rect", { class: "hit", x: m.left + band * i, y: m.top, width: band, height: ih }, svg);
        hit.addEventListener("mouseenter", () => {
          let html = o.series.map((s) => row(s.name, fmt(s.values[i]), tone(s.tone || "ink"))).join("");
          if (o.stacked && o.series.length > 1) html += row("Total", fmt(totals[i]));
          t.show(`<div class="tip-title">${(o.titles || o.labels)[i]}</div>${html}`, cx(i), y(o.stacked ? totals[i] : Math.max(...o.series.map((s) => s.values[i]))));
        });
        hit.addEventListener("mouseleave", t.hide);
      });
    });
  }

  /* ------------------------------------------------------------------------
     Donut
     { items: [{ label, value, tone }], format, thickness }
     ------------------------------------------------------------------------ */
  function donut(target, options) {
    return create(target, options, ({ svg, w, h, o, tip: t, tone, animate }) => {
      const fmt = o.format || fmtDefault;
      const size = Math.min(w, h);
      const cx = w / 2;
      const cy = h / 2;
      const r = size / 2 - 4;
      const thick = o.thickness || Math.max(10, r * 0.22);
      const total = o.items.reduce((a, b) => a + b.value, 0);
      const circ = 2 * Math.PI * (r - thick / 2);
      let offset = 0;
      o.items.forEach((it, i) => {
        const len = (it.value / total) * circ;
        const c = node("circle", {
          cx, cy, r: r - thick / 2, fill: "none", stroke: tone(it.tone), "stroke-width": thick,
          "stroke-dasharray": `${Math.max(0, len - 3)} ${circ}`, "stroke-dashoffset": -offset,
          transform: `rotate(-90 ${cx} ${cy})`, style: "cursor:pointer;transition:stroke-width 160ms",
        }, svg);
        if (animate) c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: i * 80, fill: "backwards" });
        const mid = offset + len / 2;
        offset += len;
        c.addEventListener("mouseenter", () => {
          c.setAttribute("stroke-width", thick + 4);
          const a = (mid / circ) * Math.PI * 2 - Math.PI / 2;
          t.show(`<div class="tip-title">${it.label}</div>${row("Value", fmt(it.value), tone(it.tone))}${row("Share", `${((it.value / total) * 100).toFixed(1)}%`)}`, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        });
        c.addEventListener("mouseleave", () => {
          c.setAttribute("stroke-width", thick);
          t.hide();
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     Sparkline
     { values, labels, tone, type: "line"|"bars", even, format }
     even: true draws every bar at full strength (uptime, status)
     ------------------------------------------------------------------------ */
  function spark(target, options) {
    return create(target, options, ({ svg, w, h, o, tip: t, tone }) => {
      const fmt = o.format || fmtDefault;
      const p = 3;
      const lo = o.type === "bars" ? 0 : Math.min(...o.values);
      const hi = Math.max(...o.values);
      const n = o.values.length;
      const color = tone(o.tone || "ink");
      const y = (v) => p + (h - 2 * p) * (1 - (v - lo) / (hi - lo || 1));
      let x;
      if (o.type === "bars") {
        const band = w / n;
        const bw = Math.max(2, band * 0.56);
        x = (i) => band * i + band / 2;
        o.values.forEach((v, i) => {
          node("rect", { x: x(i) - bw / 2, y: y(v), width: bw, height: Math.max(2, h - p - y(v)), rx: Math.min(2, bw / 2), fill: color, opacity: o.even || i === n - 1 ? 1 : 0.32 }, svg);
        });
      } else {
        x = (i) => p + ((w - 2 * p) * i) / (n - 1);
        const d = curve(o.values.map((v, i) => [x(i), y(v)]));
        node("path", { d, fill: "none", stroke: color, "stroke-width": 1.75, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
        node("circle", { cx: x(n - 1), cy: y(o.values[n - 1]), r: 3, fill: color }, svg);
      }
      const hit = node("rect", { class: "hit", x: 0, y: 0, width: w, height: h }, svg);
      hit.addEventListener("mousemove", (e) => {
        const box = svg.getBoundingClientRect();
        const i = Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - box.left) / box.width) * n)));
        t.show(`${o.labels ? `<div class="tip-title">${o.labels[i]}</div>` : ""}<div class="tip-row"><b>${fmt(o.values[i])}</b></div>`, x(i), y(o.values[i]));
      });
      hit.addEventListener("mouseleave", t.hide);
    });
  }

  /* Declarative sparklines: data-spark="1,2,3" data-tone="blue" data-type="bars" data-even */
  function autoSparks(root = document) {
    root.querySelectorAll("[data-spark]").forEach((el) => {
      if (el.picaSpark) return;
      el.picaSpark = spark(el, {
        values: el.dataset.spark.split(",").map(Number),
        tone: el.dataset.tone,
        type: el.dataset.type,
        even: el.hasAttribute("data-even"),
      });
    });
  }

  window.Plot = { line, bars, donut, spark, autoSparks, token };
  if (document.readyState !== "loading") autoSparks();
  else document.addEventListener("DOMContentLoaded", () => autoSparks());
})();
