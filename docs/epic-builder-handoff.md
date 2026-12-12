# Epic Builder Handoff — Urology Proc Doc SmartForm

**Audience:** Epic Builder Implementing Urology Procedure Documentation  
**Source Mock:** Cloudflare Workers App In Repo `urology_proc_doc` (`public/` + `src/`)  
**Clinical Content Basis:** Interactive Urology SmartForm Demo HTML (65 Procedures + Shared Modules)  
**Visual Basis:** Cystostomy Proc Doc Review Video + Style Brief

---

## 1. Screen Map (Match The Mock)

### Layout — Three Panes

| Pane | Epic Analogue | Contents |
|------|---------------|----------|
| **Left** | Patient / Activity Context | Demo Patient Demographics; Chart Links (Procedures / Providers / Diagnosis With Red Required Dots); Searchable Category / Procedure List |
| **Center** | NoteWriter | **Category Buttons** → SmartForm (Procedure Pick First) |
| **Right** | Create Note / **My Note** | Live Prose Preview Generated From Form Clicks (Pane Width **416px**, ~30% Wider Than Original 320px) |

### Workflow (Epic Proc Doc — Michael UX)

1. Land On **Select Procedures**: Show **Category Buttons Only** (One Button Per Category).
2. Click A **Category** (e.g. Catheter) → **Launch Straight Into The SmartForm** For That Category (No Separate Intermediate Procedure Grid).
3. **First SmartForm Question:** Pick The Individual Procedure In That Category (Toggle/Pill Choices).
4. **Then Form Sections (Same Groupings As My Note — Outline Exact):**  
   - **Procedure Details** — **Procedure Performed** → **Date Of Procedure** → **Proceduralist** → **Assistant(s)** (Plus Location / Time Per Staff Rules: MSH / MSSN / MSW / Ambulatory / Other + Native Date/Time).  
   - **Diagnosis and Indication** — **Preprocedure Diagnosis** → **Postprocedure Diagnosis** → **Indication for Procedure**.  
   - **Preprocedure Preparation** — **Informed Consent**, **Procedural Time-Out**, **Anesthesia**, **Medications Administered** (+ Position / Prep / Antibiotics / Sedation When Applicable). Cystostomy: Consent / Time-Out + Sedation Only From Legacy CORE.  
   - **Procedure Description and Findings** — **Description Of Procedure**, **Findings**, Procedure-Specific Fields, **Specimens**, **Implants / Devices**, **Estimated Blood Loss**, **Complications**.  
   - **Postprocedure Management** — **Patient Tolerance**, **Disposition**, **Recommendations**, **Follow-up** (+ Completion / Comments When Present).
5. Click Toggle/Pill Options; **My Note** Updates Immediately. Selecting **Other** Opens A Cascade Text Field; The Note Prints The Typed Value (**Never** The Word “Other”).

### My Note Format (Required)

Match Outline Image `uploads/procedure-note-outline.png` (Project Store) **Exactly**.

1. Title: **Procedure Note** (Bold).
2. **Bold Section Headings** (Title Case — Not ALL CAPS).
3. **Indented** Field Lines: **Field:** (Bold, With Colon) + Answer (Non-Bold).
4. **Horizontal Rules Between Sections**. No Italics.

**Section Inventory (Fixed Order)**

| Section | Fields |
|---------|--------|
| **Patient Identification** | Patient Name `@NAME@` · Date Of Birth `@DOB@` · Medical Record Number `@MRN@` |
| **Procedure Details** | Procedure Performed · Date Of Procedure · Proceduralist · Assistant(s) (+ Location / Time When Documented) |
| **Diagnosis and Indication** | Preprocedure Diagnosis · Postprocedure Diagnosis · Indication for Procedure |
| **Preprocedure Preparation** | Informed Consent · Procedural Time-Out · Anesthesia · Medications Administered (+ Other Prep When Present) |
| **Procedure Description and Findings** | Description Of Procedure · Findings · Specimens · Implants / Devices · Estimated Blood Loss · Complications (+ Procedure-Specific Fields) |
| **Postprocedure Management** | Patient Tolerance · Disposition · Recommendations · Follow-up |

Example Shape:

```
Procedure Note

Patient Identification
  Patient Name: @NAME@
  Date of Birth: @DOB@
  Medical Record Number: @MRN@
────────────────
Procedure Details
  Procedure Performed: Cystostomy
  Date of Procedure: 12/12/2026
  Proceduralist: Michael Gorin, M.D.
  Assistant(s): None
────────────────
Diagnosis and Indication
  Preprocedure Diagnosis: Urinary Retention
  Postprocedure Diagnosis: Urinary Retention
  Indication for Procedure: …
────────────────
…
```

### Title Case

Use **Title Case** On Important Words Only In UI Labels, Buttons, Sections, And Note Headings / Fields (Mock Applies Display-Time Title Case). Keep Small Words Lowercase Mid-Phrase (`and`, `of`, `the`, `a`, `by`, …) Unless They Are The First Word. Preserve Short Clinical Acronyms (`MRN`, `MSH`, `BCG`). Avoid Italics.

### Category List (From SmartForm Data — Source Of Truth)

Mock Uses The **12** Categories Already Present On Procedures In `PROC_DOC_DATA` (Not Invented). Michael Referenced ~16 Epic Buttons; Confirm Whether Epic Has Additional Categories Beyond This Set:

| # | Category | Example Procedures |
|---|----------|-------------------|
| 1 | Catheter | Cystostomy, Urethral Catheter Insertion / Exchange / Removal, Bladder Instillation (Non-Onc), … |
| 2 | Endoscopy | Flexible / Rigid Cystoscopy, Stent Removal, Bladder Biopsy, … |
| 3 | Urethra | Dilation, Meatal Dilation, Meatotomy |
| 4 | Voiding | PVR, Uroflow, Urodynamics, … |
| 5 | Ultrasound | Renal, Bladder, TRUS, Scrotal, Penile Doppler |
| 6 | Prostate | Biopsy Variants, Fiducials, Spacer |
| 7 | BPH | PUL, Water Vapor, Temporary Implant |
| 8 | Reproductive | Vasectomy, Circumcision, Hydrocele Aspiration, … |
| 9 | Sexual Medicine | ICI Teaching, Priapism, Peyronie Injection, … |
| 10 | Oncology | BCG, Intravesical Chemo, ADT |
| 11 | Functional | PTNS, SNM, Pessary, Bulking |
| 12 | Minor Procedures | Skin Lesion Biopsy, Wart Treatment, I&D, Suture Removal, … |

### Chrome Details To Preserve

- Compact Segoe UI / Tahoma / Arial (~11–13px Body, ~14–16px Titles)
- App Background `#F0F4F8`, Panels `#FFFFFF`, Borders `#C0C8D0`, Accent `#005A9C`
- Selected Toggles: Solid `#005A9C` Fill + White Text
- Top Tab Underline For Active Workspace Tab
- Action Bar: View Charges / Providers / Surveys (Placeholders In Mock)
- Extreme Density; Labels Left, Controls Inline To The Right
- Sticky Notes In The Web Mock Are **Tester Overlay Only** — Do Not Build Into Epic

---

## 2. Field Inventory (Builder Mapping)

### Featured: Cystostomy (`CYSST`) — Verbatim From Proc Doc Video

Modules: `CORE` (Consent + Time-Out Only) · `SEDATION` · `PROCDET` · `POSTPROC` · `COMMENTS` (Self-Contained Epic Template; Other Procedures Still Use Full CORE / CATH / URINE Libraries). **Do Not** Add Separate Date / Authorizing / Provider Header Fields — Covered By Shared Staff / Setting.

| UI Section | Field ID | Label | Control | Options (Verbatim Data) | Epic Mapping Notes |
|------------|----------|-------|---------|-------------------------|--------------------|
| Procedure Details | META_* | Location / Proceduralist / Assistants / Date / Time | Mixed | Campus Pills; Text; Native Date/Time | Shared On Every Procedure |
| Diagnosis and Indication | META_07–08 · CORE_01 | Pre-/Postprocedure Diagnosis · Indication for Procedure | Text | — | |
| Preprocedure Preparation | CORE_02–03 | Informed Consent / Procedural Time-Out | Single Toggle | Written… / Performed… | |
| Preprocedure Preparation | SED_01–03 | Sedation / Anesthesia / Local | Single Toggle | None / Anxiolysis / … | |
| Preprocedure Preparation | STD_01 | Medications Administered | Text | — | Template-Standard |
| Procedure Description and Findings | STD_02–05 | Description / Findings / Implants / EBL | Text | — | Then DET_* / Libraries |
| Procedure Description and Findings | DET_01–06 | Complexity / Catheter / Ultrasound / Attempts / Urine | Toggles | As In Video | |
| Postprocedure Management | CORE_11 · STD_06 · CORE_16–17 | Patient Tolerance · Disposition · Recommendations · Follow-up | Mixed | — | |
| Postprocedure Management | POST_01 · COM_01 | Completion / Comments | Toggle / Text | Tolerated Well… / … | |

**Selected Toggle Chrome:** Solid Medium-Dark Blue (`#005A9C`) Fill + White Text.

### Shared Modules (All Procedures)

| Module | Note / Form Section | Typical Fields |
|--------|---------------------|----------------|
| META (All Procedures) | Procedure Details + Diagnosis and Indication | Location → Proceduralist → Assistant(s); Date / Time; Diagnoses; Other Cascades Never Print “Other” |
| STD (All Procedures) | Prep / Description / Post | Medications Administered; Description; Findings; Implants / Devices; EBL; Disposition |
| CORE | Split Across Sections | Indication → Diagnosis; Consent / Time-Out / Prep / Anesthesia → Preprocedure; Specimens / Complications → Description and Findings; Tolerance / Recommendations / Follow-up → Postprocedure (Cystostomy: Consent + Time-Out Only From CORE) |
| SEDATION | Preprocedure Preparation | Sedation Type, Anesthesia, Local Anesthetic |
| CATH / URINE / SCOPE / … | Procedure Description and Findings | Procedure-Specific Libraries |
| POSTPROC / COMMENTS | Postprocedure Management | Completion Narrative; Comments |

**Control Types In Data Model**

- `Single-select` → Epic Toggle / Pill Button Group (Radio Behavior; Click Again Clears In Mock)
- `Multi-select` → Same Visual Toggles, Multi-Value
- `Text` / `Numeric` → Short Inputs (Lookup / Calendar Icons Optional In Epic)

**Conditional Visibility** Is Encoded Per Field. Rebuild Equivalent Show / Hide Rules In SmartForms / LPAs.

**Repeat Groups:** Fields With Rule `Repeat Per …` Support “+ Add Another”.

Full Tuples Live In `public/js/data.js` (`PROC_DOC_DATA.p` Procedures, `.f` Fields).

### Procedure Catalog

**66** Procedures (Including Featured Cystostomy) Under The **12 Categories** Above. Form Questions Cascade After The Procedure Is Chosen As The First SmartForm Answer.

---

## 3. Sticky Note Feedback Log (Mock Only — Not For Epic)

- Stickies **Must Attach To A Specific Form Element** (`fieldId` / Field Label). Free-Float-Only Placement Is Rejected.
- **Cancel** Dismisses / Backs Out **Without Saving** (Not Blocked By Empty Required Comment). Escape Also Discards.
- Log Captures: Element / Field, Author, Timestamp, Comment (Plus Procedure + Section Context).
- **Download CSV:** `/api/notes.csv` (Also Linked From Mock Toolbar And `/review`).
- **Re-Upload CSV:** `/review` → Upload CSV (Optional “Replace All Existing”) Posts To `/api/notes/import` So Michael Can Edit Offline And Push Changes Back.

CSV Columns: `id, createdAt, updatedAt, author, procedureCode, procedureName, section, fieldId, fieldLabel, comment, xPct, yPct, pane, clientId` (`fieldId` + `comment` Required).

---

## 4. Epic-Mapping Notes

1. **SmartForm / Proc Doc Template Per Procedure** Composed From Shared Blocks (CORE / CATH / URINE / …) Rather Than One Monolithic Form.
2. **Macro / SmartText:** Wire Toggles To Append Sectioned, Bold-Label Prose Into The Note (Right Pane Behavior). Prefer Epic-Native Note Generation Over Free-Text Only. Lead With Bold **Procedure Note**, Then The Six Outline Sections (**Patient Identification** With `@NAME@` / `@DOB@` / `@MRN@`, **Procedure Details**, **Diagnosis and Indication**, **Preprocedure Preparation**, **Procedure Description and Findings**, **Postprocedure Management**) With Indented **Field:** Answer Lines And Rules Between Sections.
3. **Required Indicators:** Providers + Diagnosis Red Dots In Left Nav — Wire To Real Required Documentation Checks.
4. **Date / Time:** Mock Uses Native Date / Time Selectors On Staff / Setting (And Other Clock Fields Such As Phenylephrine Administration Time). Epic Should Use Calendar / Clock Controls.
5. **Cystostomy First:** Use Video Walkthrough As Acceptance Criteria For Look-And-Feel And Click → Note Latency.
6. **Do Not** Ship The Web Sticky-Note Layer In Epic; Use It Only For Gathering Change Requests During Mock Review (`/review`).

---

## 5. Deploy / Open The Mock

Repo: `urology_proc_doc`  
Local: `npm Install && Npm Run Dev` → `/` And `/review.html`  
Hosting: Cloudflare Workers + Assets + KV — See Repo `docs/deploy.md`.

**Live Mock (Cloudflare Workers — Michael’s Account):**  
- App: https://urology-proc-doc.michaelagorin.workers.dev/  
- Review: https://urology-proc-doc.michaelagorin.workers.dev/review  
- Sticky CSV Download: https://urology-proc-doc.michaelagorin.workers.dev/api/notes.csv  
- Health: https://urology-proc-doc.michaelagorin.workers.dev/api/health  

Deployed With `wrangler Deploy` After Device OAuth (`michaelagorin@gmail.com`). Bound To KV `NOTES` (`3d2703d9f0634f68b506dc3b9a001b7c`). Redeploy: `Npm Run Deploy` From Repo Root.

---

## 6. Open Questions For Michael

1. Epic Shows ~**16** Category Buttons; SmartForm Data Has **12**. Which Additional Categories (If Any) Should We Add?
2. Confirm **Cystostomy** Field Set Vs Shared CORE+CATH Library For Other Catheter Procedures — Trim For Go-Live?
3. CPT / Charge Capture: Mock “View Charges” Is Placeholder — Which Procedures Need Linked Charges?
4. Any Procedures To **Exclude** From Phase 1 Epic Build? (Five Sticky Notes On Catheter **Procedure** Pick Say Only “Remove This Procedure” With No Per-Option Target — Confirm Which Five. **Pending — Do Not Remove Until Clarified.**)
5. Who Is The Epic Builder Contact, And Should Sticky-Note Review Stay Open During Build Or Freeze After Sign-Off?
