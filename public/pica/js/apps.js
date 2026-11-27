/* ==========================================================================
   Pica — apps (mail, chat, calendar, kanban, tasks, files)
   Demo behaviour only: nothing is sent or stored. Hook your own API calls
   where the comments say so.
   ========================================================================== */

(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const toast = (m) => window.Pica?.toast(m);
  const pad = (n) => String(n).padStart(2, "0");

  /* Mail: select a message, search the list -------------------------------- */
  const mailList = $("#mailList");
  if (mailList) {
    const items = $$("li", mailList);
    const reader = $(".reader");
    const open = (li) => {
      items.forEach((x) => {
        x.setAttribute("aria-selected", String(x === li));
        x.tabIndex = x === li ? 0 : -1;
      });
      li.classList.remove("is-unread");
      $$("[data-field]", reader).forEach((f) => {
        const v = li.dataset[`r${f.dataset.field[0].toUpperCase()}${f.dataset.field.slice(1)}`];
        if (v != null) f.textContent = v;
      });
    };
    items.forEach((li, i) => {
      li.addEventListener("click", () => open(li));
      li.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(li); }
        const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
        if (step) {
          e.preventDefault();
          const next = items[(i + step + items.length) % items.length];
          next.focus();
          open(next);
        }
      });
    });
    const search = $("[data-mail-search]");
    const empty = $("[data-mail-empty]");
    search?.addEventListener("input", () => {
      const q = search.value.trim().toLowerCase();
      let n = 0;
      items.forEach((li) => {
        li.hidden = q && !li.textContent.toLowerCase().includes(q);
        if (!li.hidden) n++;
      });
      empty?.classList.toggle("is-visible", n === 0);
    });
  }

  /* Chat: switch conversation, send a message, receive a demo reply ------- */
  const chatForm = $("#chatForm");
  if (chatForm) {
    const log = $("#chatLog");
    const input = $("#chatInput");
    const name = $("#chatName");
    const status = $("#chatStatus");
    const avatar = $("#chatAvatar");
    const scroll = () => (log.scrollTop = log.scrollHeight);
    const now = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
    const add = (text, me) => {
      const msg = document.createElement("div");
      msg.className = `msg${me ? " is-me" : ""}`;
      msg.innerHTML = `${me ? "" : `<span class="avatar avatar--sm">${avatar.textContent}</span>`}<div><div class="bubble"></div><time>${now()}</time></div>`;
      msg.querySelector(".bubble").textContent = text;
      log.appendChild(msg);
      scroll();
    };
    const replies = ["Got it, thanks!", "Let me check and come back to you.", "Perfect 👌", "Can we talk about it at standup?"];
    let r = 0;
    chatForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      add(text, true);
      input.value = "";
      // Replace this timeout with your realtime channel
      setTimeout(() => add(replies[r++ % replies.length], false), 1100);
    });
    $$("[data-chat]").forEach((b) =>
      b.addEventListener("click", () => {
        $$("[data-chat]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        b.querySelector(".nav-count")?.remove();
        name.textContent = b.dataset.chat;
        status.textContent = b.dataset.status;
        const src = b.querySelector(".avatar");
        avatar.textContent = src ? src.textContent : "#";
        avatar.className = src ? src.className : "avatar presence";
        input.focus();
      })
    );
    const search = $("[data-chat-search]");
    search?.addEventListener("input", () => {
      const q = search.value.trim().toLowerCase();
      $$("[data-chat]").forEach((b) => (b.hidden = q && !b.textContent.toLowerCase().includes(q)));
    });
    scroll();
  }

  /* Calendar: month grid, filters, new events ------------------------------ */
  const cal = $("#cal");
  if (cal) {
    const today = new Date();
    let view = new Date(today.getFullYear(), today.getMonth(), 1);
    const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const tones = { work: "c-ink", client: "c-yellow", team: "c-blue", personal: "c-pink" };
    const names = { work: "Work", client: "Clients", team: "Team", personal: "Personal" };
    // Demo events, placed relative to today so the calendar never looks empty
    const rel = (days, time, title, calName) => {
      const d = new Date(today);
      d.setDate(d.getDate() + days);
      return { date: iso(d), time, title, cal: calName };
    };
    const events = [
      rel(-9, "10:00", "Sprint 13 review", "team"), rel(-6, "14:00", "Northvale workshop", "client"),
      rel(-3, "09:30", "Dentist", "personal"), rel(-2, "11:00", "Budget check-in", "work"),
      rel(0, "09:00", "Standup", "team"), rel(0, "15:00", "Quarry Labs go/no-go", "client"),
      rel(1, "13:00", "Design critique", "team"), rel(2, "10:30", "Portal launch prep", "client"),
      rel(3, "18:30", "Climbing", "personal"), rel(4, "09:00", "Quarterly planning", "work"),
      rel(6, "16:00", "Webinar dry run", "work"), rel(8, "11:00", "Northvale handover", "client"),
      rel(10, "14:30", "1:1 with Rafael", "team"), rel(13, "10:00", "Sprint 15 kick-off", "team"),
      rel(16, "12:00", "Lunch with Sofia", "personal"), rel(19, "09:30", "Board update", "work"),
    ];
    const visible = () => new Set($$("#calFilters input:checked").map((i) => i.value));
    const label = (e) => new Date(`${e.date}T${e.time}`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) + ` · ${e.time}`;

    const render = () => {
      const show = visible();
      $("#calTitle").textContent = view.toLocaleDateString("en-US", { month: "long", year: "numeric" });
      const start = new Date(view);
      start.setDate(1 - ((view.getDay() + 6) % 7)); // weeks start on Monday
      let html = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => `<span class="dow" role="columnheader">${d}</span>`).join("");
      for (let i = 0; i < 42; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        const key = iso(d);
        const evs = events.filter((e) => e.date === key && show.has(e.cal)).sort((a, b) => a.time.localeCompare(b.time));
        const cls = ["day", d.getMonth() !== view.getMonth() ? "is-out" : "", key === iso(today) ? "is-today" : ""].join(" ").trim();
        html += `<div class="${cls}" role="gridcell"><span class="date">${d.getDate()}</span>${evs
          .map((e) => `<button type="button" class="event" data-ev="${events.indexOf(e)}"><span class="mark ${tones[e.cal]}"></span><span>${e.time} ${e.title}</span></button>`)
          .join("")}</div>`;
      }
      cal.innerHTML = html;
      const up = $("#upcoming");
      if (up) {
        const limit = new Date(today);
        limit.setDate(limit.getDate() + 7);
        const next = events
          .filter((e) => show.has(e.cal) && e.date >= iso(today) && e.date <= iso(limit))
          .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
          .slice(0, 5);
        up.innerHTML = next
          .map((e) => {
            const d = new Date(`${e.date}T00:00`);
            return `<li><span class="date-chip"><b>${pad(d.getDate())}</b><small>${d.toLocaleDateString("en-US", { month: "short" })}</small></span><span class="grow"><span class="title">${e.title}</span><span class="meta">${e.time} · ${names[e.cal]}</span></span><span class="mark ${tones[e.cal]}"></span></li>`;
          })
          .join("");
      }
    };

    cal.addEventListener("click", (e) => {
      const b = e.target.closest("[data-ev]");
      if (!b) return;
      const ev = events[b.dataset.ev];
      const dlg = $("#eventView");
      dlg.querySelector('[data-field="title"]').textContent = ev.title;
      dlg.querySelector('[data-field="when"]').textContent = label(ev);
      dlg.querySelector('[data-field="cal"]').textContent = names[ev.cal];
      dlg.showModal();
    });
    $("#calPrev").addEventListener("click", () => { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); render(); });
    $("#calNext").addEventListener("click", () => { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); render(); });
    $("#calToday").addEventListener("click", () => { view = new Date(today.getFullYear(), today.getMonth(), 1); render(); });
    $("#calFilters").addEventListener("change", render);

    const form = $("#eventForm");
    const dateInput = $("#evDate");
    if (dateInput) dateInput.value = iso(today);
    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      // Send the new event to your API here
      events.push({ date: dateInput.value, time: $("#evTime").value, title: $("#evName").value.trim(), cal: $("#evCal").value });
      const d = new Date(`${dateInput.value}T00:00`);
      view = new Date(d.getFullYear(), d.getMonth(), 1);
      render();
      form.closest("dialog").close();
      form.reset();
      dateInput.value = iso(today);
      toast("Event added");
    });
    render();
  }

  /* Kanban: drag and drop between lanes, counts, new cards ---------------- */
  const board = $("#board");
  if (board) {
    let dragged = null;
    const count = () => $$(".lane", board).forEach((l) => ($("[data-lane-count]", l).textContent = $$(".ticket", l).length));
    const wire = (t) => {
      t.addEventListener("dragstart", (e) => {
        dragged = t;
        t.classList.add("is-dragging");
        e.dataTransfer.effectAllowed = "move";
      });
      t.addEventListener("dragend", () => {
        t.classList.remove("is-dragging");
        dragged = null;
        count();
      });
    };
    $$(".ticket", board).forEach(wire);
    $$(".lane", board).forEach((lane) => {
      lane.addEventListener("dragover", (e) => {
        if (!dragged) return;
        e.preventDefault();
        lane.classList.add("is-over");
        // Insert before the first card whose middle is below the pointer
        const after = $$(".ticket:not(.is-dragging)", lane).find((c) => e.clientY < c.getBoundingClientRect().top + c.offsetHeight / 2);
        if (after) lane.insertBefore(dragged, after);
        else lane.appendChild(dragged);
      });
      lane.addEventListener("dragleave", (e) => !lane.contains(e.relatedTarget) && lane.classList.remove("is-over"));
      lane.addEventListener("drop", (e) => {
        e.preventDefault();
        lane.classList.remove("is-over");
        // Save the new column with your API here
        toast(`Moved to ${$(".lane-head", lane).childNodes[1].textContent.trim()}`);
      });
    });
    const form = $("#cardForm");
    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const t = document.createElement("article");
      t.className = "ticket";
      t.draggable = true;
      t.innerHTML = `<div class="tag-list"><span class="badge"></span></div><strong></strong><div class="ticket-foot"><span>FD-${230 + $$(".ticket", board).length}</span><span class="avatar avatar--sm avatar--ink">EV</span></div>`;
      t.querySelector(".badge").textContent = $("#cardTag").value;
      t.querySelector("strong").textContent = $("#cardName").value.trim();
      $(`[data-lane="${$("#cardLane").value}"]`, board).appendChild(t);
      wire(t);
      count();
      form.closest("dialog").close();
      form.reset();
      toast("Card added");
    });
    count();
  }

  /* Tasks: add, complete, filter, progress --------------------------------- */
  const taskList = $("#taskList");
  if (taskList) {
    let filter = "all";
    const sync = () => {
      const items = $$("li", taskList);
      const done = items.filter((li) => li.querySelector(".check").checked);
      items.forEach((li) => {
        const isDone = li.querySelector(".check").checked;
        li.classList.toggle("is-done", isDone);
        li.hidden = (filter === "open" && isDone) || (filter === "done" && !isDone);
      });
      const pct = items.length ? Math.round((done.length / items.length) * 100) : 0;
      $("#taskSummary").textContent = `${items.length - done.length} open tasks · ${done.length} completed`;
      $("#taskPct").textContent = `${pct}%`;
      $("#taskBar").style.setProperty("--v", `${pct}%`);
    };
    taskList.addEventListener("change", sync);
    $$("[data-task-filter]").forEach((c) =>
      c.addEventListener("click", () => {
        filter = c.dataset.taskFilter;
        $$("[data-task-filter]").forEach((x) => x.setAttribute("aria-pressed", String(x === c)));
        sync();
      })
    );
    $("#taskForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = $("#taskInput");
      const title = input.value.trim();
      if (!title) return;
      const li = document.createElement("li");
      li.innerHTML = '<input type="checkbox" class="check" /><span class="task-title"><small>Inbox</small></span><span class="prio">Low</span><time>No date</time><span class="avatar avatar--sm avatar--ink">EV</span>';
      li.querySelector(".task-title").prepend(title);
      li.querySelector(".check").setAttribute("aria-label", `Complete: ${title}`);
      taskList.prepend(li);
      input.value = "";
      sync();
      toast("Task added");
    });
    sync();
  }

  /* Files: list or grid view ---------------------------------------------- */
  const fileView = $("#fileView");
  if (fileView) {
    fileView.addEventListener("pica:seg", (e) => {
      $("#fileList").hidden = e.detail !== "list";
      $("#fileGrid").hidden = e.detail !== "grid";
    });
  }
})();
