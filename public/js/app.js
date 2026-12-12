/* Epic Proc Doc NoteWriter mock — clinical content from Urology SmartForm demo */
(function () {
  const D = window.PROC_DOC_DATA;
  if (!D) throw new Error("PROC_DOC_DATA missing");

  const SECTION_NAMES = {
    HDR: "Procedure header",
    SEDATION: "Sedation",
    PROCDET: "Procedure details",
    POSTPROC: "Post-procedure details",
    COMMENTS: "Comments",
    CYSST: "Procedure details",
    CORE: "Procedure preparation and outcome",
    CATH: "Catheter characteristics and placement",
    URINE: "Urine findings",
    SCOPE: "Cystoscopic findings",
    FLOW: "Flow measurements",
    IMAGE: "Imaging documentation",
    DRUG: "Medication administration",
    LESION: "Lesion characterization",
  };

  const POST_CORE_KEYS = new Set([
    "CORE_10", "CORE_11", "CORE_12", "CORE_13", "CORE_14", "CORE_15", "CORE_16", "CORE_17", "CORE_18",
  ]);

  const $ = (id) => document.getElementById(id);
  let proc = null;
  let selectedCat = null;
  let v = {};
  let counts = {};
  let view = "categories"; // categories | procedures | form

  /** Stable category order from SmartForm data (12 cats; Epic video ~16 — ask Michael if more needed). */
  function categoryList() {
    const seen = [];
    const set = new Set();
    for (const p of D.p) {
      if (!set.has(p[1])) {
        set.add(p[1]);
        seen.push(p[1]);
      }
    }
    return seen;
  }

  function procsInCategory(cat, q) {
    const query = (q || "").trim().toLowerCase();
    return D.p.filter((p) => {
      if (p[1] !== cat) return false;
      if (!query) return true;
      return (p[2] + " " + p[0] + " " + p[1]).toLowerCase().includes(query);
    });
  }

  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
    );
  const has = (k, x) => (Array.isArray(v[k]) ? v[k].includes(x) : v[k] === x);
  const filled = (k) => (Array.isArray(v[k]) ? v[k].length > 0 : v[k] !== undefined && v[k] !== "");
  const active = () => (proc ? proc[4].split(";").map((s) => s.trim()) : []);
  const fields = () => D.f.filter((f) => active().includes(f[0]));
  const group = (f) => (f[7].startsWith("Repeat per ") ? f[0] + "|" + f[7] : null);
  const key = (f, i = 0) => f[1] + (group(f) ? "__" + i : "");

  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function visible(f) {
    const [m, k, , , , , , c] = f;
    const success = has("CATH_11", "Successful");
    const ind =
      proc[0] === "UCIN" ? has("UCIN_02", "Indwelling") : !has("UCIN_02", "Intermittent");
    if (m === "CATH" && proc[0] === "VT" && !has("VT_08", "Yes")) return false;
    if (m === "URINE" && has("CATH_11", "Failed")) return false;
    if (m === "DRUG" && ["BCG", "IVCHEM", "SEQ"].includes(proc[0]) && !has(proc[0] + "_08", "Proceed"))
      return false;
    if (["SCOPE_20", "SCOPE_21", "SCOPE_22"].includes(k) && !["Complete", "Limited"].includes(v.SCOPE_12))
      return false;
    switch (c) {
      case "When module active":
        return true;
      case "Anesthesia not None":
        return filled("CORE_06") && !has("CORE_06", "None");
      case "Prophylaxis given":
        return has("CORE_08", "Given");
      case "Any complication":
        return filled("CORE_12") && !has("CORE_12", "None");
      case "Specimen obtained":
        return filled("CORE_14") && !has("CORE_14", "None");
      case "Resistance encountered":
        return ["Mild resistance", "Significant resistance", "Failed"].includes(v.CATH_07);
      case "Successful":
        return success;
      case "Indwelling catheter":
        return ind;
      case "Indwelling catheter and placement confirmed":
        return ind && success && filled("CATH_12");
      case "Balloon inflated":
        return ind && success && filled("CATH_12") && Number(v.CATH_14) > 0;
      case "Indwelling catheter placed":
        return ind && success;
      case "Secured":
        return ind && success && filled("CATH_16") && !has("CATH_16", "None");
      case "Urine returned":
        return ["Immediate", "Delayed"].includes(v.URINE_01);
      case "Urethra abnormal":
        return has("SCOPE_03", "Abnormal");
      case "Stricture":
        return has("SCOPE_03", "Abnormal") && has("SCOPE_04", "Stricture");
      case "Prostate present":
        return ["Normal", "Obstructing", "Previously resected"].includes(v.SCOPE_08);
      case "Bladder entered":
        return ["Complete", "Limited"].includes(v.SCOPE_12);
      case "Lesion present":
      case "Repeat per lesion":
        return ["Complete", "Limited"].includes(v.SCOPE_12) && has("SCOPE_15", "Abnormal");
      case "Waste > 0":
        return Number(v.DRUG_08) > 0;
      case "Guidewire used":
        return has("UCDF_02", "Yes");
      case "Dilation performed":
        return has("UCDF_04", "Yes");
      case "Retrograde fill":
        return has("VT_01", "Retrograde fill");
      case "DO present":
        return has("UDS_08", "Present");
      case "Stress leak":
        return has("UDS_10", "Yes");
      case "Cyst or mass present":
        return has("RENUS_08", "Present");
      default:
        return true;
    }
  }

  function prune() {
    for (const f of fields()) {
      if (!visible(f)) {
        for (const k of Object.keys(v)) {
          if (k === f[1] || k.startsWith(f[1] + "__")) delete v[k];
        }
      }
    }
  }

  function control(f, i = 0) {
    const [, id, label, type, opts, unit] = f;
    const k = key(f, i);
    let options = opts ? opts.split("/") : [];
    if (id === "CATH_01") options = ["8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28"];
    const body = options.length
      ? `<div class="choices">${options
          .map(
            (o) =>
              `<button type="button" class="toggle ${has(k, o) ? "active" : ""}" data-key="${esc(k)}" data-value="${esc(o)}" data-multi="${type === "Multi-select"}" aria-pressed="${has(k, o)}">${esc(o)}</button>`
          )
          .join("")}</div>`
      : `<input aria-label="${esc(label)}" data-input="${esc(k)}" type="${type === "Numeric" ? "number" : "text"}" ${type === "Numeric" ? 'step="any"' : ""} value="${esc(v[k] ?? "")}" placeholder="${esc(unit || "Enter details")}">`;
    return `<div class="field" data-field-id="${esc(id)}" data-field-label="${esc(label)}"><span class="label">${esc(label)}${unit ? ` <span class="unit">(${esc(unit)})</span>` : ""}</span>${body}</div>`;
  }

  function sectionTitle(mod, forPost) {
    if (mod === "CORE" && forPost) return "Post-procedure details";
    if (mod === "CYSST") return "Procedure details";
    return SECTION_NAMES[mod] || "Procedure-specific details";
  }

  function renderForm() {
    if (!proc) return;
    $("form-title").textContent = proc[2];
    $("form-meta").textContent = `${proc[1]} · ${proc[0]} · Draft SmartForm`;
    $("form-spec").textContent = proc[6] || "";
    $("btn-sample").hidden = proc[0] !== "UCIN" && proc[0] !== "CYSST";
    $("action-title").textContent = proc[2].toUpperCase();

    const epicOrder = ["HDR", "SEDATION", "PROCDET", "POSTPROC", "COMMENTS"];
    const mods = active().sort((a, b) => {
      const ia = epicOrder.indexOf(a);
      const ib = epicOrder.indexOf(b);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      if (a === proc[0]) return -1;
      if (b === proc[0]) return 1;
      if (a === "CORE") return 1;
      if (b === "CORE") return -1;
      return 0;
    });

    const html = mods
      .map((m) => {
        let fs = fields().filter((f) => f[0] === m && visible(f));
        if (!fs.length) return "";

        if (m === "HDR") return renderHeaderRow(fs);

        // Split CORE into pre / post like Epic Proc Doc video
        if (m === "CORE") {
          const pre = fs.filter((f) => !POST_CORE_KEYS.has(f[1]));
          const post = fs.filter((f) => POST_CORE_KEYS.has(f[1]));
          return renderSection(m, pre, false) + renderSection(m, post, true);
        }
        return renderSection(m, fs, false);
      })
      .join("");

    $("form").innerHTML = html;
    updateNote();
    window.dispatchEvent(new CustomEvent("procdoc:render", { detail: { proc } }));
  }

  function renderHeaderRow(fs) {
    return `<div class="epic-header-row" data-section="Procedure header">${fs
      .map((f) => {
        const k = key(f);
        const lookup = f[1] === "HDR_02" || f[1] === "HDR_03";
        const input = lookup
          ? `<span class="lookup-wrap"><input data-input="${esc(k)}" type="text" value="${esc(v[k] ?? "")}" placeholder="Search…"><button type="button" class="lookup-btn" tabindex="-1" aria-label="Lookup">⌕</button></span>`
          : `<input data-input="${esc(k)}" type="text" value="${esc(v[k] ?? "")}" placeholder="${f[1] === "HDR_01" ? "MM/DD/YYYY" : ""}">`;
        return `<div class="field" data-field-id="${esc(f[1])}" data-field-label="${esc(f[2])}"><span class="label">${esc(f[2])}</span>${input}</div>`;
      })
      .join("")}</div>`;
  }

  function renderSection(m, fs, forPost) {
    if (!fs.length) return "";
    const seen = new Set();
    const body = fs
      .map((f) => {
        const g = group(f);
        if (!g) return control(f);
        if (seen.has(g)) return "";
        seen.add(g);
        const ff = fs.filter((x) => group(x) === g);
        return (
          Array.from({ length: counts[g] || 1 }, (_, i) => {
            return `<div class="repeat" data-section="${esc(sectionTitle(m, forPost))}"><h4>${esc(
              g.split("|")[1].replace("Repeat per ", "")
            )} ${i + 1}</h4>${ff.map((x) => control(x, i)).join("")}</div>`;
          }).join("") +
          `<div class="add-row"><button type="button" class="toolbar-btn" data-add="${esc(g)}">+ Add another</button></div>`
        );
      })
      .join("");
    return `<section class="section" data-section="${esc(sectionTitle(m, forPost))}"><h3>${esc(
      sectionTitle(m, forPost)
    )}</h3>${body}</section>`;
  }

  function proseLine(label, value) {
    return `${label}: ${value}`;
  }

  function capitalize(s) {
    const t = String(s ?? "");
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
  }

  function updateNote() {
    const noteEl = $("note");
    if (!proc) {
      noteEl.textContent =
        view === "procedures"
          ? "Select a procedure in this category to begin documentation."
          : "Select a category, then a procedure, to begin documentation.";
      noteEl.classList.add("placeholder");
      $("btn-copy").disabled = true;
      $("progress-label").textContent = "0 of 0 visible fields documented";
      $("progress-bar").style.width = "0%";
      return;
    }

    const fs = fields().filter(visible);
    const lines = [];
    let total = 0;
    let done = 0;
    for (const f of fs) {
      const g = group(f);
      for (let i = 0; i < (g ? counts[g] || 1 : 1); i++) {
        const k = key(f, i);
        total++;
        if (filled(k)) {
          done++;
          const label =
            f[2] + (g ? " (" + g.split("|")[1].replace("Repeat per ", "") + " " + (i + 1) + ")" : "");
          const raw = Array.isArray(v[k]) ? v[k].join(", ") : v[k];
          const skipUnit = !f[5] || f[5] === "count" || f[5] === "numeric";
          const val = String(raw) + (skipUnit ? "" : " " + f[5]);
          // Epic My Note: bold-ish "Label: value" (video uses bold labels)
          if (f[1] === "SED_01") lines.push(proseLine("Sedation type", capitalize(raw)));
          else if (f[1] === "DET_06") lines.push(proseLine("Urine characteristics", Array.isArray(v[k]) ? v[k].join(", ") : raw));
          else if (f[1] === "URINE_03") lines.push(proseLine("Urine character", raw));
          else if (f[1] === "CATH_01") lines.push(proseLine("Catheter size", String(raw) + " Fr"));
          else lines.push(proseLine(label, val));
        }
      }
    }

    let note = proc[2] + "\n\n";
    if (proc[0] === "UCIN" && has("CATH_11", "Successful")) {
      const a = [v.CATH_01 ? v.CATH_01 + " Fr" : "", v.CATH_02, v.CATH_03].filter(Boolean).join(" ");
      note += (a ? "A " + a + " catheter" : "A catheter") + " was inserted" + (has("CATH_07", "None") ? " without difficulty" : "") + ". ";
      if (["Immediate", "Delayed"].includes(v.URINE_01)) {
        note +=
          "There was return of " +
          [v.URINE_02 ? v.URINE_02 + " mL of" : "", v.URINE_04?.toLowerCase(), v.URINE_03?.toLowerCase(), "urine"]
            .filter(Boolean)
            .join(" ") +
          ". ";
      }
      {
        const f14 = fields().find((f) => f[1] === "CATH_14");
        if (f14 && visible(f14) && filled("CATH_14")) {
          note +=
            "The balloon was inflated with " +
            v.CATH_14 +
            " mL" +
            (filled("CATH_15") ? " of " + String(v.CATH_15).toLowerCase() : "") +
            ". ";
        }
        const f18 = fields().find((f) => f[1] === "CATH_18");
        if (f18 && visible(f18) && filled("CATH_18")) {
          note += "Drainage system: " + v.CATH_18 + ". ";
        }
      }
      note += "\n\n";
    } else if (proc[0] === "UCIN" && has("CATH_11", "Failed")) {
      note += "Catheter insertion was unsuccessful.\n\n";
    }

    note += lines.length ? lines.join("\n") : "No findings entered.";
    // Render Epic-style bold labels in My Note pane
    noteEl.innerHTML = lines.length || note.includes("\n\n")
      ? esc(note).replace(/^([^:\n]+):/gm, "<strong>$1:</strong>")
      : esc(note);
    noteEl.classList.toggle("placeholder", !lines.length);
    $("btn-copy").disabled = false;
    $("progress-label").textContent = `${done} of ${total} visible fields documented (not a completeness check)`;
    $("progress-bar").style.width = (total ? (done / total) * 100 : 0) + "%";
  }

  function renderCategories() {
    const q = ($("search").value || "").trim().toLowerCase();
    const cats = categoryList().filter((c) => {
      if (!q) return true;
      if (c.toLowerCase().includes(q)) return true;
      return procsInCategory(c, q).length > 0;
    });
    $("picker-view").innerHTML =
      `<div class="proc-grid-head"><div><h1 class="form-title">Select Procedures</h1><p class="form-sub">Choose a category (Epic Proc Doc step 1 of 2).</p></div></div>` +
      `<div class="cat-grid">${cats
        .map((cat) => {
          const n = procsInCategory(cat).length;
          return `<button type="button" class="cat-tile" data-cat="${esc(cat)}"><span class="name">${esc(
            cat
          )}</span><span class="meta">${n} procedure${n === 1 ? "" : "s"}</span></button>`;
        })
        .join("")}</div>` +
      (cats.length ? "" : `<p class="form-sub">No categories match.</p>`);
  }

  function renderProcedurePicker() {
    const q = ($("search").value || "").trim();
    const list = procsInCategory(selectedCat, q);
    $("picker-view").innerHTML =
      `<div class="proc-grid-head"><div><h1 class="form-title">${esc(
        selectedCat
      )}</h1><p class="form-sub">Select the exact procedure to open documentation (step 2 of 2).</p></div></div>` +
      `<div class="proc-grid">${list
        .map(
          (p) =>
            `<button type="button" class="proc-tile" data-pick="${esc(p[0])}"><span class="name">${esc(
              p[2]
            )}</span><span class="meta">${esc(p[0])}</span></button>`
        )
        .join("")}</div>` +
      (list.length ? "" : `<p class="form-sub">No procedures match.</p>`);
  }

  function renderPicker() {
    if (view === "procedures" && selectedCat) renderProcedurePicker();
    else renderCategories();
  }

  function renderProcList() {
    const q = ($("search").value || "").trim().toLowerCase();
    if (view === "categories" || (!selectedCat && view !== "form" && view !== "procedures")) {
      $("proc-list").innerHTML = categoryList()
        .filter((c) => !q || c.toLowerCase().includes(q) || procsInCategory(c, q).length)
        .map(
          (cat) =>
            `<button type="button" data-cat-nav="${esc(cat)}" class="${
              selectedCat === cat ? "active" : ""
            }">${esc(cat)}<span class="cat">${procsInCategory(cat).length} procedures</span></button>`
        )
        .join("");
      return;
    }
    const cat = selectedCat || (proc && proc[1]);
    const list = cat
      ? procsInCategory(cat, q)
      : D.p.filter((p) => !q || (p[2] + " " + p[0] + " " + p[1]).toLowerCase().includes(q));
    $("proc-list").innerHTML = list
      .map(
        (p) =>
          `<button type="button" data-proc="${esc(p[0])}" class="${proc && proc[0] === p[0] ? "active" : ""}">${esc(
            p[2]
          )}<span class="cat">${esc(p[1])} · ${esc(p[0])}</span></button>`
      )
      .join("");
  }

  function syncChrome() {
    const onForm = view === "form";
    const onPick = view === "categories" || view === "procedures";
    $("picker-view").classList.toggle("hide", !onPick);
    $("form-view").classList.toggle("hide", !onForm);
    $("btn-back").hidden = view === "categories";
    $("btn-reset").hidden = !onForm;
    $("btn-sample").hidden = !onForm || !proc || (proc[0] !== "UCIN" && proc[0] !== "CYSST");
    $("tab-form").disabled = !onForm;
    document.querySelector('.tab[data-tab="procedures"]').classList.toggle("active", onPick);
    $("tab-form").classList.toggle("active", onForm);
    if (view === "categories") $("action-title").textContent = "Select a category";
    else if (view === "procedures") $("action-title").textContent = selectedCat || "Select a procedure";
    else if (proc) $("action-title").textContent = proc[2].toUpperCase();
    $("btn-back").textContent =
      view === "form" ? "← Procedures" : view === "procedures" ? "← Categories" : "← Back";
  }

  function setView(next) {
    view = next;
    if (view === "categories") {
      selectedCat = null;
      proc = null;
      v = {};
      counts = {};
      renderCategories();
      updateNote();
    } else if (view === "procedures") {
      proc = null;
      v = {};
      counts = {};
      renderProcedurePicker();
      updateNote();
    }
    syncChrome();
    renderProcList();
    window.dispatchEvent(new CustomEvent("procdoc:view", { detail: { view, proc, category: selectedCat } }));
  }

  function openCategory(cat) {
    selectedCat = cat;
    setView("procedures");
  }

  function openProc(code, { force } = {}) {
    const next = D.p.find((p) => p[0] === code);
    if (!next) return;
    if (proc && Object.keys(v).length && proc[0] !== code && !force) {
      if (!confirm("Switch procedure and discard current entries?")) return;
    }
    proc = next;
    selectedCat = next[1];
    v = {};
    counts = {};
    view = "form";
    syncChrome();
    renderForm();
    renderProcList();
    window.dispatchEvent(new CustomEvent("procdoc:view", { detail: { view, proc, category: selectedCat } }));
  }

  function loadSample() {
    if (!proc) return;
    if (proc[0] === "CYSST") {
      v = {
        SED_01: "moderate sedation",
        DET_01: "simple",
        DET_02: "Foley",
        DET_03: "24 Fr",
        DET_04: "yes",
        DET_05: "1",
        DET_06: ["dark", "cloudy"],
        POST_01: "procedure terminated at patient's request",
      };
    } else if (proc[0] === "UCIN") {
      v = {
        UCIN_01: "Retention",
        UCIN_02: "Indwelling",
        UCIN_03: "Sterile",
        CATH_01: "16",
        CATH_02: "100% silicone",
        CATH_03: "Straight",
        CATH_07: "None",
        CATH_11: "Successful",
        CATH_12: ["Urine return"],
        URINE_01: "Immediate",
        URINE_03: "Yellow",
        URINE_04: "Clear",
      };
    }
    prune();
    renderForm();
    toast("Sample values loaded");
  }

  // Events
  $("search").addEventListener("input", () => {
    renderProcList();
    if (view === "categories" || view === "procedures") renderPicker();
  });

  $("proc-list").addEventListener("click", (e) => {
    const catBtn = e.target.closest("[data-cat-nav]");
    if (catBtn) {
      openCategory(catBtn.dataset.catNav);
      return;
    }
    const b = e.target.closest("[data-proc]");
    if (b) openProc(b.dataset.proc);
  });

  $("picker-view").addEventListener("click", (e) => {
    const cat = e.target.closest("[data-cat]");
    if (cat) {
      openCategory(cat.dataset.cat);
      return;
    }
    const b = e.target.closest("[data-pick]");
    if (b) openProc(b.dataset.pick);
  });

  $("btn-back").addEventListener("click", () => {
    if (view === "form") {
      if (Object.keys(v).length && !confirm("Leave this procedure and discard entries?")) return;
      v = {};
      counts = {};
      proc = null;
      setView(selectedCat ? "procedures" : "categories");
      return;
    }
    if (view === "procedures") setView("categories");
  });

  document.querySelector('.tab[data-tab="procedures"]').addEventListener("click", () => {
    if (view === "form") {
      if (Object.keys(v).length && !confirm("Leave this procedure and discard entries?")) return;
      v = {};
      counts = {};
      proc = null;
    }
    setView("categories");
  });

  $("form").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.add) {
      counts[b.dataset.add] = (counts[b.dataset.add] || 1) + 1;
      renderForm();
      return;
    }
    const k = b.dataset.key;
    if (!k) return;
    const x = b.dataset.value;
    if (b.dataset.multi === "true") {
      const a = Array.isArray(v[k]) ? v[k] : [];
      v[k] =
        a.includes(x) ? a.filter((y) => y !== x) : x === "None" ? ["None"] : [...a.filter((y) => y !== "None"), x];
    } else {
      v[k] = v[k] === x ? "" : x;
    }
    prune();
    renderForm();
  });

  function visibleIds() {
    return new Set(fields().filter(visible).map((f) => f[1]));
  }

  $("form").addEventListener("input", (e) => {
    const k = e.target.dataset.input;
    if (k) {
      v[k] = e.target.value;
      updateNote();
    }
  });

  // Only re-render when visibility actually changes — avoids swallowing the next toggle click
  $("form").addEventListener("change", (e) => {
    if (!e.target.dataset.input) return;
    const before = visibleIds();
    prune();
    const after = visibleIds();
    let same = before.size === after.size;
    if (same) for (const id of before) if (!after.has(id)) same = false;
    if (same) updateNote();
    else renderForm();
  });

  $("btn-reset").addEventListener("click", () => {
    if (confirm("Clear all entries?")) {
      v = {};
      counts = {};
      renderForm();
    }
  });

  $("btn-sample").addEventListener("click", loadSample);

  $("btn-copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("note").textContent);
      toast("Note copied");
    } catch {
      toast("Select and copy the note manually");
    }
  });

  // Deep-link support for review page
  const params = new URLSearchParams(location.search);
  const deepProc = params.get("proc");
  if (deepProc) openProc(deepProc, { force: true });
  else setView("categories");

  window.ProcDoc = {
    getProcedure: () => proc,
    getView: () => view,
    getCategory: () => selectedCat,
    openProc,
    openCategory,
  };
})();
