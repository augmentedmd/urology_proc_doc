/* Sticky-note feedback overlay — field-anchored; persisted via Workers KV API */
(function () {
  const toolbar = document.getElementById("feedback-toolbar");
  const modeBtn = document.getElementById("btn-sticky-mode");
  const hint = document.getElementById("sticky-hint");
  const dialog = document.getElementById("sticky-dialog");
  const form = document.getElementById("sticky-form");
  const textEl = document.getElementById("sticky-text");
  const authorEl = document.getElementById("sticky-author");
  const metaEl = document.getElementById("sticky-anchor-meta");
  const titleEl = document.getElementById("sticky-dialog-title");
  const center = document.getElementById("pane-center");
  const csvBtn = document.getElementById("btn-csv-download");

  const CLIENT_KEY = "urology-proc-doc-client-id";
  const AUTHOR_KEY = "urology-proc-doc-author";

  let notes = [];
  let placing = false;
  let draft = null;
  let drag = null;

  function clientId() {
    let id = localStorage.getItem(CLIENT_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(CLIENT_KEY, id);
    }
    return id;
  }

  function toast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function fmtTime(iso) {
    try {
      return (
        new Date(iso).toLocaleString("en-US", {
          timeZone: "America/New_York",
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        }) + " ET"
      );
    } catch {
      return iso;
    }
  }

  function escapeHtml(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
    );
  }

  function currentProc() {
    return window.ProcDoc?.getProcedure?.() || null;
  }

  function ensureOverlayHost() {
    let host = document.getElementById("sticky-host");
    if (!host) {
      host = document.createElement("div");
      host.id = "sticky-host";
      host.className = "sticky-host";
      center.style.position = "relative";
      center.appendChild(host);
    }
    host.style.height = Math.max(center.scrollHeight, center.clientHeight) + "px";
    return host;
  }

  function fieldAnchorPoint(fieldEl) {
    const centerRect = center.getBoundingClientRect();
    const fr = fieldEl.getBoundingClientRect();
    const xPct = Math.min(
      0.92,
      Math.max(0.02, (fr.right - centerRect.left - 24) / Math.max(centerRect.width, 1))
    );
    const yPct = Math.min(
      0.95,
      Math.max(
        0.02,
        (fr.top - centerRect.top + center.scrollTop + fr.height / 2) / Math.max(center.scrollHeight, 1)
      )
    );
    return { xPct, yPct };
  }

  function resolveAnchor(target) {
    const field = target?.closest?.("[data-field-id]");
    if (!field) return null;
    const section = target?.closest?.("[data-section], .section");
    const proc = currentProc();
    const pos = fieldAnchorPoint(field);
    return {
      pane: "center",
      procedureCode: proc?.[0] || window.ProcDoc?.getCategory?.() || null,
      procedureName: proc?.[2] || window.ProcDoc?.getCategory?.() || null,
      fieldId: field.dataset.fieldId || null,
      fieldLabel: field.dataset.fieldLabel || null,
      section: section?.dataset?.section || section?.querySelector("h3")?.textContent || null,
      xPct: pos.xPct,
      yPct: pos.yPct,
    };
  }

  function positionForNote(n) {
    const a = n.anchor || {};
    if (a.fieldId) {
      const el = document.querySelector(`.field[data-field-id="${CSS.escape(a.fieldId)}"]`);
      if (el) {
        const pos = fieldAnchorPoint(el);
        return { xPct: pos.xPct, yPct: pos.yPct };
      }
    }
    return { xPct: a.xPct || 0.1, yPct: a.yPct || 0.1 };
  }

  function renderNotes() {
    const host = ensureOverlayHost();
    const proc = currentProc();
    const cat = window.ProcDoc?.getCategory?.();
    const visible = notes.filter((n) => {
      if (!n.anchor) return false;
      if (!n.anchor.fieldId) return false;
      if (!proc && !cat) return false;
      if (proc) return !n.anchor.procedureCode || n.anchor.procedureCode === proc[0];
      // Category SmartForm before procedure pick: show stickies for PROC_PICK in this category context
      return n.anchor.fieldId === "PROC_PICK";
    });

    host.innerHTML = visible
      .map((n) => {
        const pos = positionForNote(n);
        const a = n.anchor;
        return `<div class="sticky-note" data-id="${n.id}" data-field-id="${escapeHtml(a.fieldId || "")}" style="left:${pos.xPct * 100}%;top:${pos.yPct * 100}%;">
          <div class="sticky-top">
            <div>
              <div class="sticky-author">${escapeHtml(n.author || "Anonymous")}</div>
              <div class="sticky-time">${escapeHtml(fmtTime(n.updatedAt || n.createdAt))}</div>
            </div>
          </div>
          <p class="sticky-text">${escapeHtml(n.text)}</p>
          <div class="sticky-anchor">${escapeHtml(
            [a.section, a.fieldLabel || a.fieldId].filter(Boolean).join(" · ") || "Field"
          )}</div>
          <div class="sticky-actions">
            <button type="button" data-edit="${n.id}">Edit</button>
            <button type="button" data-del="${n.id}">Delete</button>
          </div>
        </div>`;
      })
      .join("");
  }

  async function loadNotes() {
    try {
      const res = await fetch("/api/notes");
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      notes = data.notes || [];
      renderNotes();
      const focus = new URLSearchParams(location.search).get("note");
      if (focus) {
        const el = document.querySelector(`.sticky-note[data-id="${CSS.escape(focus)}"]`);
        if (el) {
          el.classList.add("flash");
          el.scrollIntoView({ block: "center", behavior: "smooth" });
        }
      }
    } catch (err) {
      console.warn("Sticky notes unavailable", err);
      hint.textContent = "API Offline — Run Npm Run Dev For Persistence";
    }
  }

  function setPlacing(on) {
    placing = on;
    document.body.classList.toggle("sticky-placing", on);
    toolbar.classList.toggle("placing", on);
    modeBtn.textContent = on ? "Click A Form Field…" : "+ Sticky Note";
    hint.textContent = on ? "Click A Specific Field Or Control (Required)" : "";
  }

  modeBtn.addEventListener("click", () => {
    if (!window.ProcDoc?.getCategory?.() && !currentProc()) {
      toast("Open A Category SmartForm First, Then Place A Sticky");
      return;
    }
    setPlacing(!placing);
  });

  if (csvBtn) {
    csvBtn.addEventListener("click", () => {
      window.location.href = "/api/notes.csv";
    });
  }

  center.addEventListener(
    "click",
    (e) => {
      if (!placing) return;
      if (e.target.closest(".sticky-note, .feedback-toolbar, dialog, .action-bar, .sticky-host")) return;
      e.preventDefault();
      e.stopPropagation();
      const anchor = resolveAnchor(e.target);
      if (!anchor || !anchor.fieldId) {
        toast("Sticky Notes Must Attach To A Form Field — Click A Field Label Or Control");
        return;
      }
      draft = { mode: "create", anchor };
      titleEl.textContent = "New Sticky Note";
      textEl.value = "";
      authorEl.value = localStorage.getItem(AUTHOR_KEY) || "";
      metaEl.textContent = [
        anchor.procedureName || "Category",
        anchor.section,
        anchor.fieldLabel || anchor.fieldId,
      ]
        .filter(Boolean)
        .join(" · ");
      setPlacing(false);
      dialog.showModal();
      textEl.focus();
    },
    true
  );

  function dismissStickyDialog() {
    draft = null;
    textEl.value = "";
    if (dialog.open) dialog.close();
  }

  const cancelBtn = document.getElementById("sticky-cancel");
  if (cancelBtn) {
    cancelBtn.addEventListener("click", (e) => {
      e.preventDefault();
      dismissStickyDialog();
    });
  }

  // Escape / backdrop dismiss — never save
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    dismissStickyDialog();
  });
  dialog.addEventListener("close", () => {
    draft = null;
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    // Only the Save submit button reaches here; Cancel is type=button
    if (!draft) {
      dismissStickyDialog();
      return;
    }
    const text = textEl.value.trim();
    if (!text) return;
    const author = authorEl.value.trim();
    if (author) localStorage.setItem(AUTHOR_KEY, author);

    if (draft.mode === "create" && !draft.anchor?.fieldId) {
      toast("Field Anchor Required");
      return;
    }

    try {
      if (draft.mode === "create") {
        const res = await fetch("/api/notes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, author, clientId: clientId(), anchor: draft.anchor }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Save Failed");
        notes.unshift(data.note);
        toast("Sticky Saved");
      } else if (draft.mode === "edit" && draft.note) {
        const res = await fetch("/api/notes/" + encodeURIComponent(draft.note.id), {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            author,
            clientId: clientId(),
            anchor: draft.note.anchor,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Update Failed");
        notes = notes.map((n) => (n.id === data.note.id ? data.note : n));
        toast("Sticky Updated");
      }
      renderNotes();
      draft = null;
      textEl.value = "";
      dialog.close();
    } catch (err) {
      toast(err.message || "Could Not Save Sticky");
    }
  });

  document.addEventListener("click", async (e) => {
    const edit = e.target.closest("[data-edit]");
    const del = e.target.closest("[data-del]");
    if (edit) {
      const note = notes.find((n) => n.id === edit.dataset.edit);
      if (!note) return;
      draft = { mode: "edit", note };
      titleEl.textContent = "Edit Sticky Note";
      textEl.value = note.text;
      authorEl.value = note.author || "";
      metaEl.textContent = [note.anchor?.procedureName, note.anchor?.section, note.anchor?.fieldLabel]
        .filter(Boolean)
        .join(" · ");
      dialog.showModal();
      return;
    }
    if (del) {
      const id = del.dataset.del;
      if (!confirm("Delete This Sticky Note?")) return;
      try {
        const res = await fetch("/api/notes/" + encodeURIComponent(id), { method: "DELETE" });
        if (!res.ok) throw new Error("Delete Failed");
        notes = notes.filter((n) => n.id !== id);
        renderNotes();
        toast("Sticky Deleted");
      } catch (err) {
        toast(err.message || "Delete Failed");
      }
    }
  });

  // Drag repositions visual only but keeps fieldId — refresh snap on next render unless explicitly moved
  document.addEventListener("pointerdown", (e) => {
    const noteEl = e.target.closest(".sticky-note");
    if (!noteEl || e.target.closest("button")) return;
    drag = {
      id: noteEl.dataset.id,
      noteEl,
      offsetX: e.clientX - noteEl.getBoundingClientRect().left,
      offsetY: e.clientY - noteEl.getBoundingClientRect().top,
      moved: false,
    };
    noteEl.setPointerCapture?.(e.pointerId);
    e.preventDefault();
  });

  document.addEventListener("pointermove", (e) => {
    if (!drag) return;
    drag.moved = true;
    const rect = center.getBoundingClientRect();
    const x = e.clientX - rect.left - drag.offsetX + 8;
    const y = e.clientY - rect.top + center.scrollTop - drag.offsetY + 8;
    drag.xPct = Math.min(0.95, Math.max(0, x / Math.max(rect.width, 1)));
    drag.yPct = Math.min(0.98, Math.max(0, y / Math.max(center.scrollHeight, 1)));
    drag.noteEl.style.left = drag.xPct * 100 + "%";
    drag.noteEl.style.top = drag.yPct * 100 + "%";
  });

  document.addEventListener("pointerup", async () => {
    if (!drag) return;
    const { id, moved, xPct, yPct } = drag;
    drag = null;
    if (!moved || xPct == null) return;
    const note = notes.find((n) => n.id === id);
    if (!note || !note.anchor?.fieldId) return;
    note.anchor = { ...note.anchor, xPct, yPct };
    try {
      const res = await fetch("/api/notes/" + encodeURIComponent(id), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: note.text,
          author: note.author,
          clientId: clientId(),
          anchor: note.anchor,
        }),
      });
      const data = await res.json();
      if (res.ok) notes = notes.map((n) => (n.id === data.note.id ? data.note : n));
    } catch {
      /* keep local */
    }
  });

  window.addEventListener("procdoc:view", renderNotes);
  window.addEventListener("procdoc:render", renderNotes);
  window.addEventListener("resize", renderNotes);

  loadNotes();
})();
