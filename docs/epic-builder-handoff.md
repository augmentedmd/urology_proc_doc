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

### Featured: Cystostomy (`CYSST`) — verbatim from Proc Doc video

Modules: `HDR` · `SEDATION` · `PROCDET` · `POSTPROC` · `COMMENTS` (self-contained Epic template; other procedures still use CORE/CATH/URINE libraries)

| UI section | Field ID | Label | Control | Options (verbatim) | Epic mapping notes |
|------------|----------|-------|---------|-------------------|--------------------|
| Header | HDR_01–03 | Date / Authorizing / Provider | Text + lookup | — | Calendar/clock + magnifying-glass lookups in Epic |
| Sedation | SED_01 | Sedation type | Single toggle | none / anxiolysis / **moderate sedation** / deep | My Note: `Sedation type: Moderate sedation` |
| Sedation | SED_02 | Anesthesia | Single toggle | none / general | |
| Sedation | SED_03 | Local anesthetic | Single toggle | none / topical application / local infiltration | |
| Procedure details | DET_01 | Complexity | Single toggle | simple / complex | Video walkthrough used both |
| Procedure details | DET_02 | Catheter type | Single toggle | Foley / pediatric feeding tube / Robinson | Video: Foley |
| Procedure details | DET_03 | Catheter size | Single toggle | 6 Fr … **24 Fr** | |
| Procedure details | DET_04 | Ultrasound used? | Single toggle | yes / no | |
| Procedure details | DET_05 | Attempts | Single toggle | 1 / 2 / 3 / 4 / 5 or more | Not free numeric |
| Procedure details | DET_06 | Urine characteristics | **Multi** toggle (2 rows in Epic) | blood-tinged / clear / **dark** / mildly cloudy / bloody / **cloudy** / foul-smelling / yellow | Multi-select |
| Post-procedure details | POST_01 | Completion | Single toggle | tolerated well… / tolerated with difficulty / terminated (clinical / **patient request** / elective) | |
| Comments | COM_01 | Comments | Text area | — | |

**Selected toggle chrome (from video):** solid medium-dark blue (`#005A9C`) fill + white text (not soft blue).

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
