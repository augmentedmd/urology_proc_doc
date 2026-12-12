/* Sticky-note feedback overlay — persisted via Workers KV API */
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

  function resolveAnchor(clientX, clientY, target) {
    const rect = center.getBoundingClientRect();
    const xPct = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(rect.width, 1)));
    const yPct = Math.min(
      1,
      Math.max(0, (clientY - rect.top + center.scrollTop) / Math.max(center.scrollHeight, 1))
    );
    const field = target?.closest?.("[data-field-id]");
    const section = target?.closest?.("[data-section], .section");
    const proc = currentProc();
    return {
      pane: "center",
      procedureCode: proc?.[0] || null,
      procedureName: proc?.[2] || null,
      fieldId: field?.dataset?.fieldId || null,
      fieldLabel: field?.dataset?.fieldLabel || null,
      section: section?.dataset?.section || section?.querySelector("h3")?.textContent || null,
      xPct,
      yPct,
    };
  }

  function renderNotes() {
    const host = ensureOverlayHost();
    const proc = currentProc();
    const visible = notes.filter((n) => {
      if (!n.anchor || !proc) return false;
      return !n.anchor.procedureCode || n.anchor.procedureCode === proc[0];
    });

    host.innerHTML = visible
      .map((n) => {
        const a = n.anchor;
        return `<div class="sticky-note" data-id="${n.id}" style="left:${(a.xPct || 0) * 100}%;top:${(a.yPct || 0) * 100}%;">
          <div class="sticky-top">
            <div>
              <div class="sticky-author">${escapeHtml(n.author || "Anonymous")}</div>
              <div class="sticky-time">${escapeHtml(fmtTime(n.updatedAt || n.createdAt))}</div>
            </div>
          </div>
          <p class="sticky-text">${escapeHtml(n.text)}</p>
          <div class="sticky-anchor">${escapeHtml(
            [a.section, a.fieldLabel].filter(Boolean).join(" · ") || "Area"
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
      hint.textContent = "API offline — run npm run dev for persistence";
    }
  }

  function setPlacing(on) {
    placing = on;
    document.body.classList.toggle("sticky-placing", on);
    toolbar.classList.toggle("placing", on);
    modeBtn.textContent = on ? "Click form to place…" : "+ Sticky note";
    hint.textContent = on ? "Click a field or area in the center pane" : "";
  }

  modeBtn.addEventListener("click", () => {
    if (!currentProc()) {
      toast("Open a procedure first, then place a sticky");
      return;
    }
    setPlacing(!placing);
  });

  center.addEventListener(
    "click",
    (e) => {
      if (!placing) return;
      if (e.target.closest(".sticky-note, .feedback-toolbar, dialog, .action-bar, .sticky-host")) return;
      e.preventDefault();
      e.stopPropagation();
      const anchor = resolveAnchor(e.clientX, e.clientY, e.target);
      draft = { mode: "create", anchor };
      titleEl.textContent = "New sticky note";
      textEl.value = "";
      authorEl.value = localStorage.getItem(AUTHOR_KEY) || "";
      metaEl.textContent = [anchor.procedureName || "Procedure", anchor.section, anchor.fieldLabel || "Area click"]
        .filter(Boolean)
        .join(" · ");
      setPlacing(false);
      dialog.showModal();
      textEl.focus();
    },
    true
  );

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const value = e.submitter?.value || "cancel";
    if (value === "cancel" || !draft) {
      dialog.close();
      draft = null;
      return;
    }
    const text = textEl.value.trim();
    if (!text) return;
    const author = authorEl.value.trim();
    if (author) localStorage.setItem(AUTHOR_KEY, author);

    try {
      if (draft.mode === "create") {
        const res = await fetch("/api/notes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, author, clientId: clientId(), anchor: draft.anchor }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Save failed");
        notes.unshift(data.note);
        toast("Sticky saved");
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
        if (!res.ok) throw new Error(data.error || "Update failed");
        notes = notes.map((n) => (n.id === data.note.id ? data.note : n));
        toast("Sticky updated");
      }
      renderNotes();
      dialog.close();
      draft = null;
    } catch (err) {
      toast(err.message || "Could not save sticky");
    }
  });

  document.addEventListener("click", async (e) => {
    const edit = e.target.closest("[data-edit]");
    const del = e.target.closest("[data-del]");
    if (edit) {
      const note = notes.find((n) => n.id === edit.dataset.edit);
      if (!note) return;
      draft = { mode: "edit", note };
      titleEl.textContent = "Edit sticky note";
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
      if (!confirm("Delete this sticky note?")) return;
      try {
        const res = await fetch("/api/notes/" + encodeURIComponent(id), { method: "DELETE" });
        if (!res.ok) throw new Error("Delete failed");
        notes = notes.filter((n) => n.id !== id);
        renderNotes();
        toast("Sticky deleted");
      } catch (err) {
        toast(err.message || "Delete failed");
      }
    }
  });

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
    if (!note) return;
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
      if (res.ok) notes = notes.map((n) => (n.id === id ? data.note : n));
    } catch {
      /* keep local */
    }
  });

  window.addEventListener("procdoc:view", renderNotes);
  window.addEventListener("procdoc:render", renderNotes);
  window.addEventListener("resize", renderNotes);

  loadNotes();
})();
