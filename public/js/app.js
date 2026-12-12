/* Epic Proc Doc NoteWriter mock — clinical content from Urology SmartForm demo */
(function () {
  const D = window.PROC_DOC_DATA;
  if (!D) throw new Error("PROC_DOC_DATA missing");

  const SECTION_NAMES = {
    META: "Procedure Staff and Setting",
    SEDATION: "Sedation",
    PROCDET: "Procedure Details",
    POSTPROC: "Post-Procedure Details",
    COMMENTS: "Comments",
    CYSST: "Procedure Details",
    CORE: "Procedure Preparation and Outcome",
    CATH: "Catheter Characteristics and Placement",
    URINE: "Urine Findings",
    SCOPE: "Cystoscopic Findings",
    FLOW: "Flow Measurements",
    IMAGE: "Imaging Documentation",
    DRUG: "Medication Administration",
    LESION: "Lesion Characterization",
    PICK: "Procedure Selection",
  };

  /**
   * Shared staff/setting fields — order: Location → Performed by → Assistant(s) → Date → Time.
   * Rendered like Procedure (no standalone section header). Native date/time selectors.
   */
  const META_FIELDS = [
    ["META", "META_05", "Location of procedure", "Single-select", "MSH/MSSN/MSW/Ambulatory/Other", null, "Confirm if applicable", "When module active", "Blank", "Campus or setting.", "Draft"],
    ["META", "META_06", "Other location", "Text", null, null, "Confirm if applicable", "Location other", "Blank", "Free text when Location is Other.", "Draft"],
    ["META", "META_01", "Performed by", "Text", null, null, "Confirm if applicable", "When module active", "Blank", "Provider performing the procedure.", "Draft"],
    ["META", "META_02", "Assistant(s)", "Single-select", "None/Other", null, "Confirm if applicable", "When module active", "Blank", "Select None when no assistant is present.", "Draft"],
    ["META", "META_02a", "Assistant name(s)", "Text", null, null, "Confirm if applicable", "Assistants named", "Blank", "List assistant name(s) when not None.", "Draft"],
    ["META", "META_03", "Date of procedure", "Date", null, null, "Confirm if applicable", "When module active", "Blank", "Native date selector.", "Draft"],
    ["META", "META_04", "Time of procedure", "Time", null, null, "Confirm if applicable", "When module active", "Blank", "Native time selector.", "Draft"],
  ];

  /** Parent field → cascade free-text field when "Other" is selected (never print "Other" in the note). */
  const OTHER_CASCADE = {
    META_02: "META_02a",
    META_05: "META_06",
  };

  const AUTO_OTHER_FIELDS = [];
  for (const f of [...META_FIELDS, ...D.f]) {
    const id = f[1];
    if (OTHER_CASCADE[id]) continue;
    if (f[3] !== "Single-select" && f[3] !== "Multi-select") continue;
    const opts = (f[4] || "").split("/").filter(Boolean);
    // Exact "Other" only — not labels like "Other approved agent"
    if (!opts.includes("Other")) continue;
    const cid = id + "__OTHER_TEXT";
    OTHER_CASCADE[id] = cid;
    AUTO_OTHER_FIELDS.push([
      f[0],
      cid,
      (f[2] || "Details") + " details",
      "Text",
      null,
      null,
      "Confirm if applicable",
      "Other cascade",
      "Blank",
      "Free text when Other is selected.",
      "Draft",
    ]);
  }

  const POST_CORE_KEYS = new Set([
    "CORE_10", "CORE_11", "CORE_12", "CORE_13", "CORE_14", "CORE_15", "CORE_16", "CORE_17", "CORE_18",
  ]);

  /** Cystostomy keeps its own sedation/details; only Consent + Time-out from CORE. */
  const CYSST_CORE_KEYS = new Set(["CORE_02", "CORE_03"]);

  /** Modules treated as prep / consent before procedure-specific content */
  const PREP_FIRST = ["META", "SEDATION", "CORE"];

  const TITLE_CASE_SMALL = new Set([
    "a", "an", "and", "as", "at", "but", "by", "for", "from", "in", "into",
    "nor", "of", "on", "onto", "or", "over", "per", "the", "to", "vs", "via", "with",
  ]);

  const $ = (id) => document.getElementById(id);
  let proc = null;
  let selectedCat = null;
  let v = {};
  let counts = {};
  let view = "categories"; // categories | form

  function titleCase(str) {
    const s = String(str ?? "").trim();
    if (!s) return "";
    let wordIndex = 0;
    return s
      .split(/(\s+|[-/])/g)
      .map((part) => {
        if (/^\s+$/.test(part) || part === "-" || part === "/") return part;
        // Credentials / dotted initials (M.D., Ph.D.)
        if (/^[A-Za-z](\.[A-Za-z])+\.?$/.test(part)) {
          wordIndex++;
          return part
            .split(".")
            .map((p) => (p ? p.charAt(0).toUpperCase() + p.slice(1).toLowerCase() : ""))
            .join(".");
        }
        const lower = part.toLowerCase();
        const isFirst = wordIndex === 0;
        // Keep short all-caps tokens (Fr, BCG, MSH, MRN, …) unless they are small words (A, OF, …)
        if (/^[A-Z0-9]+$/.test(part) && part.length <= 5) {
          wordIndex++;
          if (!isFirst && TITLE_CASE_SMALL.has(lower)) return lower;
          return part;
        }
        wordIndex++;
        // Capitalize first letter even when the token starts with "(" or similar
        const letterIdx = part.search(/[A-Za-z]/);
        if (letterIdx < 0) return part;
        const core = part.slice(letterIdx);
        const coreLower = core.toLowerCase();
        if (!isFirst && letterIdx === 0 && TITLE_CASE_SMALL.has(coreLower)) return part.slice(0, letterIdx) + coreLower;
        const cased = coreLower.charAt(0).toUpperCase() + coreLower.slice(1);
        return part.slice(0, letterIdx) + cased;
      })
      .join("");
  }

  function titleCaseLabel(str) {
    const s = String(str ?? "").trim();
    if (!s) return "";
    // Preserve trailing ? and keep short all-caps tokens
    const m = s.match(/^(.*?)([?!.]*)$/);
    return titleCase(m[1]) + (m[2] || "");
  }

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
  const active = () =>
    proc ? ["META", ...proc[4].split(";").map((s) => s.trim()).filter(Boolean)] : [];
  const fields = () => {
    if (!proc) return [];
    const mods = new Set(active());
    return [...META_FIELDS, ...D.f, ...AUTO_OTHER_FIELDS].filter((f) => mods.has(f[0]));
  };
  const group = (f) => (f[7].startsWith("Repeat per ") ? f[0] + "|" + f[7] : null);
  const key = (f, i = 0) => f[1] + (group(f) ? "__" + i : "");
  const isCascadeField = (id) => Object.values(OTHER_CASCADE).includes(id);
  const cascadeParentHasOther = (cascadeId) => {
    const parent = Object.keys(OTHER_CASCADE).find((p) => OTHER_CASCADE[p] === cascadeId);
    if (!parent) return false;
    return has(parent, "Other");
  };

  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function visible(f) {
    if (!proc) return false;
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
      case "Assistants named":
        return has("META_02", "Other");
      case "Location other":
        return has("META_05", "Other");
      case "Other cascade":
        return cascadeParentHasOther(k);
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

  function displayOption(o) {
    return titleCaseLabel(o);
  }

  function control(f, i = 0) {
    const [, id, label, type, opts, unit] = f;
    const k = key(f, i);
    const displayLabel = titleCaseLabel(label);
    let options = opts ? opts.split("/") : [];
    if (id === "CATH_01") options = ["8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28"];
    let body;
    if (options.length) {
      body = `<div class="choices">${options
        .map(
          (o) =>
            `<button type="button" class="toggle ${has(k, o) ? "active" : ""}" data-key="${esc(k)}" data-value="${esc(o)}" data-multi="${type === "Multi-select"}" aria-pressed="${has(k, o)}">${esc(displayOption(o))}</button>`
        )
        .join("")}</div>`;
    } else {
      const inputType = type === "Numeric" ? "number" : type === "Date" ? "date" : type === "Time" ? "time" : "text";
      const ph =
        type === "Date" || type === "Time" ? "" : esc(titleCaseLabel(unit) || "Enter Details");
      body = `<input aria-label="${esc(displayLabel)}" data-input="${esc(k)}" type="${inputType}" ${
        type === "Numeric" ? 'step="any"' : ""
      } value="${esc(v[k] ?? "")}" ${ph ? `placeholder="${ph}"` : ""}>`;
    }
    return `<div class="field" data-field-id="${esc(id)}" data-field-label="${esc(displayLabel)}"><span class="label">${esc(displayLabel)}${unit ? ` <span class="unit">(${esc(unit)})</span>` : ""}</span>${body}</div>`;
  }

  function sectionTitle(mod, forPost) {
    if (mod === "CORE" && forPost) return "Post-Procedure Details";
    if (mod === "CORE" && !forPost) {
      // Cystostomy only wires Consent + Time-out from CORE
      if (proc?.[0] === "CYSST") return "Consent and Time-Out";
      return SECTION_NAMES.CORE;
    }
    if (mod === "CYSST") return "Procedure Details";
    return SECTION_NAMES[mod] || "Procedure-Specific Details";
  }

  function noteHeaderHtml(procedureLabel) {
    const lines = [
      { label: "Patient Name", value: "@NAME@" },
      { label: "Date of Birth", value: "@DOB@" },
      { label: "MRN", value: "@MRN@" },
    ];
    if (procedureLabel) lines.push({ label: "Procedure", value: procedureLabel });
    return lines
      .map(
        (ln) =>
          `<div class="note-line note-header-line"><strong>${esc(ln.label)}:</strong> ${esc(ln.value)}</div>`
      )
      .join("");
  }

  function renderProcedurePickSection() {
    if (!selectedCat) return "";
    const list = procsInCategory(selectedCat);
    const selectedCode = proc?.[0] || v.PROC_PICK || "";
    const choices = list
      .map((p) => {
        const activePick = selectedCode === p[0];
        return `<button type="button" class="toggle ${activePick ? "active" : ""}" data-proc-pick="${esc(p[0])}" aria-pressed="${activePick}">${esc(titleCaseLabel(p[2]))}</button>`;
      })
      .join("");
    return `<section class="section" data-section="Procedure Selection"><h3>Procedure Selection</h3>
      <div class="field" data-field-id="PROC_PICK" data-field-label="Procedure">
        <span class="label">Procedure</span>
        <div class="choices">${choices}</div>
      </div>
    </section>`;
  }

  function moduleOrder() {
    const epicOrder = ["META", "CORE", "SEDATION", "PROCDET", "POSTPROC", "COMMENTS"];
    const mods = active();
    return mods.slice().sort((a, b) => {
      // META + CORE (consent/timeout) + SEDATION prep first, then procedure-specific
      const prepA = PREP_FIRST.includes(a) ? 0 : 1;
      const prepB = PREP_FIRST.includes(b) ? 0 : 1;
      if (prepA !== prepB) return prepA - prepB;
      const ia = epicOrder.indexOf(a);
      const ib = epicOrder.indexOf(b);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      // Procedure-specific module after shared prep, before leftover libraries
      if (a === proc[0]) return -1;
      if (b === proc[0]) return 1;
      return a.localeCompare(b);
    });
  }

  function filterModuleFields(m, fs) {
    if (m === "CORE" && proc?.[0] === "CYSST") {
      return fs.filter((f) => CYSST_CORE_KEYS.has(f[1]));
    }
    return fs;
  }

  /** Staff/setting fields without a standalone section header (same pattern as Procedure name). */
  function renderMetaFields() {
    const fs = fields().filter((f) => f[0] === "META" && visible(f));
    if (!fs.length) return "";
    return `<div class="meta-fields" data-section="Procedure Staff and Setting">${fs.map((f) => control(f)).join("")}</div>`;
  }

  function renderForm() {
    if (!selectedCat) return;
    const catTitle = titleCaseLabel(selectedCat);
    $("form-title").textContent = proc ? titleCaseLabel(proc[2]) : catTitle;
    $("form-meta").textContent = proc
      ? `${catTitle} · ${proc[0]} · Draft SmartForm`
      : `${catTitle} · Select Procedure · Draft SmartForm`;
    $("form-spec").textContent = proc
      ? proc[6] || ""
      : "First question: choose the individual procedure in this category. Staff and setting, then consent and time-out, follow next.";
    $("btn-sample").hidden = !proc || (proc[0] !== "UCIN" && proc[0] !== "CYSST");
    $("action-title").textContent = proc ? titleCaseLabel(proc[2]) : catTitle;

    let html = renderProcedurePickSection();

    if (proc) {
      html += renderMetaFields();
      const mods = moduleOrder().filter((m) => m !== "META");
      let corePostHtml = "";
      html += mods
        .map((m) => {
          let fs = filterModuleFields(
            m,
            fields().filter((f) => f[0] === m && visible(f))
          );
          if (!fs.length) return "";

          // CORE prep first; defer CORE post until after procedure-specific modules
          if (m === "CORE") {
            if (proc[0] === "CYSST") {
              return renderSection(m, fs, false);
            }
            const pre = fs.filter((f) => !POST_CORE_KEYS.has(f[1]));
            const post = fs.filter((f) => POST_CORE_KEYS.has(f[1]));
            corePostHtml = renderSection(m, post, true);
            return renderSection(m, pre, false);
          }
          return renderSection(m, fs, false);
        })
        .join("");
      html += corePostHtml;
    }

    $("form").innerHTML = html;
    updateNote();
    window.dispatchEvent(new CustomEvent("procdoc:render", { detail: { proc, category: selectedCat } }));
  }

  function renderSection(m, fs, forPost) {
    if (!fs.length) return "";
    const title = sectionTitle(m, forPost);
    const seen = new Set();
    const body = fs
      .map((f) => {
        const g = group(f);
        if (!g) return control(f);
        if (seen.has(g)) return "";
        seen.add(g);
        const ff = fs.filter((x) => group(x) === g);
        const repeatLabel = titleCaseLabel(g.split("|")[1].replace("Repeat per ", ""));
        return (
          Array.from({ length: counts[g] || 1 }, (_, i) => {
            return `<div class="repeat" data-section="${esc(title)}"><h4>${esc(repeatLabel)} ${i + 1}</h4>${ff.map((x) => control(x, i)).join("")}</div>`;
          }).join("") +
          `<div class="add-row"><button type="button" class="toolbar-btn" data-add="${esc(g)}">+ Add Another</button></div>`
        );
      })
      .join("");
    return `<section class="section" data-section="${esc(title)}"><h3>${esc(title)}</h3>${body}</section>`;
  }

  function formatDateDisplay(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || "";
    const [y, m, d] = iso.split("-");
    return `${m}/${d}/${y}`;
  }

  function formatTimeDisplay(t) {
    if (!t || !/^\d{2}:\d{2}/.test(t)) return t || "";
    return t.slice(0, 5);
  }

  function resolveOtherValue(parentId, raw) {
    const cascadeId = OTHER_CASCADE[parentId];
    if (!cascadeId) return null;
    const cascadeVal = String(v[cascadeId] ?? "").trim();
    const replaceOther = (opt) => {
      if (opt === "Other") return cascadeVal || "";
      return displayOption(opt);
    };
    if (Array.isArray(raw)) {
      if (!raw.includes("Other")) return null;
      return raw.map(replaceOther).filter(Boolean).join(", ");
    }
    if (raw === "Other") return cascadeVal;
    return null;
  }

  function formatAnswer(f, raw) {
    const replaced = resolveOtherValue(f[1], raw);
    if (replaced !== null) return replaced;
    if (f[3] === "Date") return formatDateDisplay(raw);
    if (f[3] === "Time") return formatTimeDisplay(raw);
    // Free-text / numeric answers keep author typing (no Title Case)
    if (f[3] === "Text" || f[3] === "Numeric") {
      if (f[1] === "CATH_01") return String(raw) + " Fr";
      const skipUnit = !f[5] || f[5] === "count" || f[5] === "numeric";
      return skipUnit ? String(raw) : String(raw) + " " + f[5];
    }
    if (Array.isArray(raw)) return raw.map(displayOption).join(", ");
    if (f[1] === "CATH_01") return String(raw) + " Fr";
    const skipUnit = !f[5] || f[5] === "count" || f[5] === "numeric";
    const shown = displayOption(raw);
    return skipUnit ? shown : shown + " " + f[5];
  }

  function updateNote() {
    const noteEl = $("note");
    if (!selectedCat) {
      noteEl.textContent = "Select a category to begin documentation.";
      noteEl.classList.add("placeholder");
      $("btn-copy").disabled = true;
      $("progress-label").textContent = "0 of 0 Visible Fields Documented";
      $("progress-bar").style.width = "0%";
      return;
    }

    if (!proc) {
      noteEl.innerHTML =
        `<div class="note-doc"><div class="note-title"><strong><u>UROLOGY PROCEDURE NOTE</u></strong></div>` +
        `<div class="note-header-block">${noteHeaderHtml("")}</div></div>`;
      noteEl.classList.add("placeholder");
      $("btn-copy").disabled = true;
      $("progress-label").textContent = "0 of 0 Visible Fields Documented";
      $("progress-bar").style.width = "0%";
      return;
    }

    const sections = [];
    const metaLines = [];
    const mods = moduleOrder();
    let total = 0;
    let done = 0;

    function pushFieldLines(fsList, into) {
      for (const f of fsList) {
        if (isCascadeField(f[1])) continue; // folded into parent "Other" value
        const g = group(f);
        for (let i = 0; i < (g ? counts[g] || 1 : 1); i++) {
          const k = key(f, i);
          total++;
          if (!filled(k)) continue;
          // If Other selected but cascade empty, still count progress on parent once cascade filled
          if (OTHER_CASCADE[f[1]]) {
            const raw = v[k];
            const isOther = raw === "Other" || (Array.isArray(raw) && raw.includes("Other"));
            if (isOther && !String(v[OTHER_CASCADE[f[1]]] ?? "").trim()) continue;
          }
          done++;
          const label =
            titleCaseLabel(f[2]) +
            (g ? " (" + titleCaseLabel(g.split("|")[1].replace("Repeat per ", "")) + " " + (i + 1) + ")" : "");
          const value = formatAnswer(f, v[k]);
          if (!value) continue;
          into.push({ label, value });
        }
      }
    }

    function pushSection(title, fsList) {
      const lines = [];
      pushFieldLines(fsList, lines);
      if (lines.length) sections.push({ title, lines });
    }

    let deferredPost = null;
    for (const m of mods) {
      let fs = filterModuleFields(
        m,
        fields().filter((f) => f[0] === m && visible(f))
      );
      if (!fs.length) continue;
      if (m === "META") {
        pushFieldLines(fs, metaLines);
        continue;
      }
      if (m === "CORE") {
        if (proc[0] === "CYSST") {
          pushSection(sectionTitle(m, false), fs);
        } else {
          pushSection(
            sectionTitle(m, false),
            fs.filter((f) => !POST_CORE_KEYS.has(f[1]))
          );
          deferredPost = fs.filter((f) => POST_CORE_KEYS.has(f[1]));
        }
      } else {
        pushSection(sectionTitle(m, false), fs);
      }
    }
    if (deferredPost) pushSection(sectionTitle("CORE", true), deferredPost);

    const html =
      `<div class="note-doc">` +
      `<div class="note-title"><strong><u>UROLOGY PROCEDURE NOTE</u></strong></div>` +
      `<div class="note-header-block">${noteHeaderHtml(titleCaseLabel(proc[2]))}` +
      metaLines
        .map(
          (ln) =>
            `<div class="note-line note-header-line"><strong>${esc(ln.label)}:</strong> ${esc(ln.value)}</div>`
        )
        .join("") +
      `</div>` +
      sections
        .map(
          (sec) =>
            `<div class="note-section"><div class="note-section-h"><strong>${esc(sec.title)}</strong></div>` +
            sec.lines
              .map(
                (ln) =>
                  `<div class="note-line"><strong>${esc(ln.label)}:</strong> ${esc(ln.value)}</div>`
              )
              .join("") +
            `</div>`
        )
        .join("") +
      `</div>`;

    noteEl.innerHTML = html;
    noteEl.classList.toggle("placeholder", done === 0 && !metaLines.length);
    $("btn-copy").disabled = false;
    $("progress-label").textContent = `${done} of ${total} Visible Fields Documented (Not a Completeness Check)`;
    $("progress-bar").style.width = (total ? (done / total) * 100 : 0) + "%";
  }

  function notePlainText() {
    const noteEl = $("note");
    if (!proc) return noteEl.textContent || "";
    const out = ["UROLOGY PROCEDURE NOTE", ""];
    const headerBlock = noteEl.querySelector(".note-header-block");
    if (headerBlock) {
      headerBlock.querySelectorAll(".note-header-line").forEach((ln) => {
        out.push(ln.textContent.replace(/\s+/g, " ").trim());
      });
      out.push("");
    }
    noteEl.querySelectorAll(".note-section").forEach((sec) => {
      const h = sec.querySelector(".note-section-h");
      if (h) out.push(h.textContent.trim());
      sec.querySelectorAll(".note-line").forEach((ln) => {
        out.push("  " + ln.textContent.replace(/\s+/g, " ").trim());
      });
      out.push("");
    });
    return out.join("\n").trim();
  }

  function renderCategories() {
    const q = ($("search").value || "").trim().toLowerCase();
    const cats = categoryList().filter((c) => {
      if (!q) return true;
      if (c.toLowerCase().includes(q)) return true;
      return procsInCategory(c, q).length > 0;
    });
    $("picker-view").innerHTML =
      `<div class="proc-grid-head"><div><h1 class="form-title">Select Procedures</h1><p class="form-sub">Choose A Category To Open The SmartForm.</p></div></div>` +
      `<div class="cat-grid">${cats
        .map((cat) => {
          const n = procsInCategory(cat).length;
          return `<button type="button" class="cat-tile" data-cat="${esc(cat)}"><span class="name">${esc(
            titleCaseLabel(cat)
          )}</span><span class="meta">${n} Procedure${n === 1 ? "" : "s"}</span></button>`;
        })
        .join("")}</div>` +
      (cats.length ? "" : `<p class="form-sub">No Categories Match.</p>`);
  }

  function renderProcList() {
    const q = ($("search").value || "").trim().toLowerCase();
    if (view === "categories" || !selectedCat) {
      $("proc-list").innerHTML = categoryList()
        .filter((c) => !q || c.toLowerCase().includes(q) || procsInCategory(c, q).length)
        .map(
          (cat) =>
            `<button type="button" data-cat-nav="${esc(cat)}" class="${
              selectedCat === cat ? "active" : ""
            }">${esc(titleCaseLabel(cat))}<span class="cat">${procsInCategory(cat).length} Procedures</span></button>`
        )
        .join("");
      return;
    }
    const list = procsInCategory(selectedCat, q);
    $("proc-list").innerHTML = list
      .map(
        (p) =>
          `<button type="button" data-proc="${esc(p[0])}" class="${proc && proc[0] === p[0] ? "active" : ""}">${esc(
            titleCaseLabel(p[2])
          )}<span class="cat">${esc(titleCaseLabel(p[1]))} · ${esc(p[0])}</span></button>`
      )
      .join("");
  }

  function syncChrome() {
    const onForm = view === "form";
    $("picker-view").classList.toggle("hide", onForm);
    $("form-view").classList.toggle("hide", !onForm);
    $("btn-back").hidden = view === "categories";
    $("btn-reset").hidden = !onForm;
    $("btn-sample").hidden = !onForm || !proc || (proc[0] !== "UCIN" && proc[0] !== "CYSST");
    $("tab-form").disabled = !onForm;
    document.querySelector('.tab[data-tab="procedures"]').classList.toggle("active", !onForm);
    $("tab-form").classList.toggle("active", onForm);
    if (view === "categories") $("action-title").textContent = "Select A Category";
    else if (proc) $("action-title").textContent = titleCaseLabel(proc[2]);
    else if (selectedCat) $("action-title").textContent = titleCaseLabel(selectedCat);
    $("btn-back").textContent = "← Categories";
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
    }
    syncChrome();
    renderProcList();
    window.dispatchEvent(new CustomEvent("procdoc:view", { detail: { view, proc, category: selectedCat } }));
  }

  function openCategory(cat) {
    selectedCat = cat;
    proc = null;
    v = {};
    counts = {};
    view = "form";
    syncChrome();
    renderForm();
    renderProcList();
    window.dispatchEvent(new CustomEvent("procdoc:view", { detail: { view, proc, category: selectedCat } }));
  }

  function selectProcedure(code, { force } = {}) {
    const next = D.p.find((p) => p[0] === code);
    if (!next) return;
    selectedCat = next[1];
    if (proc && proc[0] === code) {
      v.PROC_PICK = code;
      renderForm();
      renderProcList();
      return;
    }
    if (proc && Object.keys(v).length && proc[0] !== code && !force) {
      if (!confirm("Switch Procedure And Discard Current Entries?")) return;
    }
    proc = next;
    v = { PROC_PICK: code };
    counts = {};
    view = "form";
    syncChrome();
    renderForm();
    renderProcList();
    window.dispatchEvent(new CustomEvent("procdoc:view", { detail: { view, proc, category: selectedCat } }));
  }

  function openProc(code, opts) {
    const next = D.p.find((p) => p[0] === code);
    if (!next) return;
    selectedCat = next[1];
    selectProcedure(code, opts);
  }

  function loadSample() {
    if (!proc) return;
    if (proc[0] === "CYSST") {
      v = {
        PROC_PICK: "CYSST",
        META_05: "MSH",
        META_01: "Michael Gorin, M.D.",
        META_02: "None",
        META_03: "2026-12-12",
        META_04: "09:30",
        CORE_02: "Written",
        CORE_03: "Performed",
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
        PROC_PICK: "UCIN",
        META_05: "Ambulatory",
        META_01: "Michael Gorin, M.D.",
        META_02: "None",
        META_03: "2026-12-12",
        META_04: "09:30",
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
    toast("Sample Values Loaded");
  }

  // Events
  $("search").addEventListener("input", () => {
    renderProcList();
    if (view === "categories") renderCategories();
  });

  $("proc-list").addEventListener("click", (e) => {
    const catBtn = e.target.closest("[data-cat-nav]");
    if (catBtn) {
      openCategory(catBtn.dataset.catNav);
      return;
    }
    const b = e.target.closest("[data-proc]");
    if (b) selectProcedure(b.dataset.proc);
  });

  $("picker-view").addEventListener("click", (e) => {
    const cat = e.target.closest("[data-cat]");
    if (cat) openCategory(cat.dataset.cat);
  });

  $("btn-back").addEventListener("click", () => {
    if (view === "form") {
      if ((proc && Object.keys(v).length > 1) || (!proc && Object.keys(v).length)) {
        if (!confirm("Leave This SmartForm And Discard Entries?")) return;
      }
      setView("categories");
    }
  });

  document.querySelector('.tab[data-tab="procedures"]').addEventListener("click", () => {
    if (view === "form") {
      if ((proc && Object.keys(v).length > 1) || (!proc && Object.keys(v).length)) {
        if (!confirm("Leave This SmartForm And Discard Entries?")) return;
      }
    }
    setView("categories");
  });

  $("form").addEventListener("click", (e) => {
    const pick = e.target.closest("[data-proc-pick]");
    if (pick) {
      selectProcedure(pick.dataset.procPick);
      return;
    }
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
    if (confirm("Clear All Entries?")) {
      const keep = v.PROC_PICK;
      v = keep ? { PROC_PICK: keep } : {};
      counts = {};
      renderForm();
    }
  });

  $("btn-sample").addEventListener("click", loadSample);

  $("btn-copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(notePlainText());
      toast("Note Copied");
    } catch {
      toast("Select And Copy The Note Manually");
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
    titleCaseLabel,
  };
})();
