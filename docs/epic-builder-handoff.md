# Epic builder handoff — Urology Proc Doc SmartForm

**Audience:** Epic builder implementing Urology Procedure Documentation  
**Source mock:** Cloudflare Workers app in repo `urology_proc_doc` (`public/` + `src/`)  
**Clinical content basis:** Interactive Urology SmartForm demo HTML (65 procedures + shared modules)  
**Visual basis:** Cystostomy Proc Doc review video + style brief

---

## 1. Screen map (match the mock)

### Layout — three panes

| Pane | Epic analogue | Contents |
|------|---------------|----------|
| **Left** | Patient / activity context | Demo patient demographics; chart links (Procedures / Providers / Diagnosis with red required dots); searchable procedure list |
| **Center** | NoteWriter | Procedure grid → selected procedure form with dense toggle groups |
| **Right** | Create Note / **My Note** | Live prose preview generated from form clicks |

### Workflow (from Cystostomy video)

1. Land on **Procedures** grid (empty My Note).
2. Click a procedure (e.g. **Cystostomy**) → center becomes the documentation form.
3. Click toggle/pill options (sedation, complexity, catheter type/size, attempts, urine color, post-procedure).
4. **My Note** appends lines immediately (e.g. `Anesthesia: Moderate sedation`, `Urine character: Dark red`).

### Chrome details to preserve

- Compact Segoe UI / Tahoma / Arial (~11–13px body, ~14–16px titles)
- App background `#F0F4F8`, panels `#FFFFFF`, borders `#C0C8D0`, accent `#005A9C`
- Selected toggles: background `#E6F0FA`, border `#005A9C`
- Top tab underline for active workspace tab
- Action bar: View Charges / Providers / Surveys (placeholders in mock)
- Extreme density; labels left, controls inline to the right
- Sticky notes in the web mock are **tester overlay only** — do not build into Epic

---

## 2. Field inventory (builder mapping)

### Featured: Cystostomy (`CYSST`) — video-aligned

Modules: `CYSST` + `CORE` + `CATH` + `URINE`

| UI section | Field ID | Label | Control | Options / unit | Epic mapping notes |
|------------|----------|-------|---------|----------------|--------------------|
| Procedure details | CYSST_01 | Sedation | Single toggle | None / Local / Moderate sedation / General | Video: “moderate sedation” → note line `Anesthesia: …` |
| Procedure details | CYSST_02 | Complexity | Single toggle | Simple / Complex | Video: “simple” |
| Procedure details | CYSST_03 | Catheter type | Single toggle | Foley / Malecot / Suprapubic / Other | Video: “Foley” |
| Catheter… | CATH_01 | Size | Toggle Fr sizes | 8–28 Fr | Video: “24 Fr” |
| Catheter… | CATH_08 | Attempts | Numeric | count | Video: “1” |
| Urine findings | URINE_03 | Color | Single toggle | Colorless… / Dark red / … | Video: “dark” → `Urine character` |
| Procedure details | CYSST_04 | Post-procedure details | Single toggle | Completed… / **Procedure terminated at patient's request** / … | Video post-procedure choice |
| (+ full CORE/CATH/URINE) | — | Prep, consent, placement, urine volume/clarity, etc. | Mixed | See data.js | Shared catheter documentation library |

### Shared modules (all procedures)

| Module | Section title in mock | Typical fields |
|--------|----------------------|----------------|
| CORE | Procedure preparation and outcome / Post-procedure details | Indication, consent, time-out, position, prep, anesthesia, antibiotics, completion, tolerance, complications, specimens, instructions, follow-up |
| CATH | Catheter characteristics and placement | Size, material, tip, lumens, difficulty, attempts, outcome, balloon, securement, drainage |
| URINE | Urine findings | Return, volume, color, clarity, contents, testing |
| SCOPE | Cystoscopic findings | Urethra/prostate/bladder/lesion findings |
| FLOW / IMAGE / DRUG / LESION | As named | Procedure-specific |

**Control types in data model**

- `Single-select` → Epic toggle/pill button group (radio behavior; click again clears in mock)
- `Multi-select` → same visual toggles, multi-value (no visual distinction until used — Epic quirk)
- `Text` / `Numeric` → short inputs (lookup/calendar icons optional in Epic)

**Conditional visibility** is encoded per field (`When module active`, `Successful`, `Urine returned`, etc.). Rebuild equivalent show/hide rules in SmartForms / LPAs.

**Repeat groups:** fields with rule `Repeat per …` support “+ Add another” (e.g. lesions).

Full tuples live in `public/js/data.js` (`PROC_DOC_DATA.p` procedures, `.f` fields).

### Procedure catalog (categories)

Catheter, Endoscopy, Urethra, Voiding, Ultrasound, Prostate, BPH, Reproductive, Sexual medicine, Oncology, Functional, Minor procedures — **66** entries including featured Cystostomy.

---

## 3. Epic-mapping notes

1. **SmartForm / Proc Doc template per procedure** composed from shared blocks (CORE/CATH/URINE/…) rather than one monolithic form.
2. **Macro / SmartText:** wire toggles to append labeled prose into the note (right pane behavior). Prefer Epic-native note generation over free-text only.
3. **Required indicators:** Providers + Diagnosis red dots in left nav — wire to real required documentation checks.
4. **Authorizing provider / date-time:** video shows lookup + calendar/clock; mock uses plain text where clinical demo had free text — add Epic lookup components in build.
5. **Cystostomy first:** use video walkthrough as acceptance criteria for look-and-feel and click→note latency.
6. **Do not** ship the web sticky-note layer in Epic; use it only for gathering change requests during mock review (`/review.html`).

---

## 4. Deploy / open the mock

Repo: `urology_proc_doc`  
Local: `npm install && npm run dev` → `/` and `/review.html`  
Hosting: Cloudflare Workers + assets + KV — see repo `docs/deploy.md`.

---

## 5. Open questions for Michael

1. Confirm **Cystostomy** field set (sedation / complexity / Foley / Fr / attempts / urine / post-proc) vs full CORE+CATH library — trim for go-live?
2. Should **My Note** use sentence macros (UCIN sample prose) everywhere, or label:value lines only?
3. CPT / charge capture: mock “View Charges” is placeholder — which procedures need linked charges?
4. Any procedures in the 65-list to **exclude** from phase 1 Epic build?
5. Who is the Epic builder contact, and should sticky-note review stay open during build or freeze after sign-off?
