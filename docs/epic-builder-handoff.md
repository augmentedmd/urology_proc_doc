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
4. **Then Form Sections (Same Groupings As My Note):**  
   - **PROCEDURAL INFORMATION** — Location Of Procedure (MSH / MSSN / MSW / Ambulatory / Other + Free Text) → **Proceduralist** → **Assistant(s)** (None / Other + Names) → **Date Of Procedure** (Native Date) → **Time Of Procedure** (Native Time) → **Preprocedure Diagnosis** → **Postprocedure Diagnosis** → **Indication** (When CORE Includes It).  
   - **PREPROCEDURE PREPARATION** — **Informed Consent**, **Procedural Time-Out**, Remaining Prep (Position / Prep / Anesthesia / Antibiotics When Applicable), Sedation Module, **Medications Administered**. Cystostomy: Consent / Time-Out + Sedation Only From Legacy CORE (No Separate Date / Authorizing / Provider Header Row).  
   - **PROCEDURE** — **Description Of Procedure**, **Findings**, Procedure-Specific Fields, **Specimens**, **Implants / Devices**, **Estimated Blood Loss**, **Complications**.  
   - **POSTPROCEDURE MANAGEMENT** — Completion / Tolerance / Instructions / Follow-Up / Comments (And Cystostomy `POST_01`).
5. Click Toggle/Pill Options; **My Note** Updates Immediately. Selecting **Other** Opens A Cascade Text Field; The Note Prints The Typed Value (**Never** The Word “Other”).

### My Note Format (Required)

Match Template Image `uploads/note-section-template.png` (Project Store).

1. Title Line: **UROLOGY PROCEDURE NOTE** — Bold **And** Underlined (Optional Lead-In Above Sections).
2. **Blank Line**, Then **ALL CAPS Gray Section Headers** With A Thin Horizontal Rule Above Each Header.
3. Under Each Section: **Field:** (Bold, With Colon) + Answer (Non-Bold). Left-Aligned. **Single-Paragraph Spacing**. No Italics.

**Section Inventory (Fixed Order)**

| Section | Fields |
|---------|--------|
| **PATIENT IDENTIFICATION** | Patient Name `@NAME@` · Date Of Birth `@DOB@` · Medical Record Number `@MRN@` |
| **PROCEDURAL INFORMATION** | Procedure · Date Of Procedure · Proceduralist · Assistant(s) · Preprocedure Diagnosis · Postprocedure Diagnosis · Indication (+ Location / Time When Documented) |
| **PREPROCEDURE PREPARATION** | Informed Consent · Procedural Time-Out · Anesthesia · Medications Administered (+ Other Prep When Present) |
| **PROCEDURE** | Description Of Procedure · Findings · Specimens · Implants / Devices · Estimated Blood Loss · Complications (+ Procedure-Specific Fields) |
| **POSTPROCEDURE MANAGEMENT** | Post-Procedure Fields (Completion, Tolerance, Instructions, Follow-Up, Comments, …) |

Example Shape:

```
UROLOGY PROCEDURE NOTE

PATIENT IDENTIFICATION
Patient Name: @NAME@
Date of Birth: @DOB@
Medical Record Number: @MRN@

PROCEDURAL INFORMATION
Procedure: Cystostomy
Location of Procedure: MSH
Proceduralist: Michael Gorin, M.D.
Assistant(s): None
Date of Procedure: 12/12/2026
Time of Procedure: 09:30
Preprocedure Diagnosis: Urinary Retention
Postprocedure Diagnosis: Urinary Retention

PREPROCEDURE PREPARATION
Informed Consent: Written
Procedural Time-Out: Performed
Sedation Type: Moderate Sedation
Medications Administered: None

PROCEDURE
Description of Procedure: Cystostomy Tube Placement Under Moderate Sedation.
Findings: Dark, Cloudy Urine Returned.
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
| PROCEDURAL INFORMATION | META_* | Location / Proceduralist / Assistants / Date / Time / Diagnoses | Mixed | Campus Pills; Text; Native Date/Time | Shared On Every Procedure |
| PREPROCEDURE PREPARATION | CORE_02–03 | Informed Consent / Procedural Time-Out | Single Toggle | Written… / Performed… | After Procedural Information |
| PREPROCEDURE PREPARATION | SED_01 | Sedation Type | Single Toggle | None / Anxiolysis / Moderate Sedation / Deep | |
| PREPROCEDURE PREPARATION | SED_02 | Anesthesia | Single Toggle | None / General | |
| PREPROCEDURE PREPARATION | SED_03 | Local Anesthetic | Single Toggle | None / Topical Application / Local Infiltration | |
| PREPROCEDURE PREPARATION | STD_01 | Medications Administered | Text | — | Template-Standard On Every Procedure |
| PROCEDURE | STD_02–05 | Description / Findings / Implants / EBL | Text | — | Template-Standard; Then DET_* |
| PROCEDURE | DET_01 | Complexity | Single Toggle | Simple / Complex | |
| PROCEDURE | DET_02 | Catheter Type | Single Toggle | Foley / Pediatric Feeding Tube / Robinson | |
| PROCEDURE | DET_03 | Catheter Size | Single Toggle | 6 Fr … 24 Fr | |
| PROCEDURE | DET_04 | Ultrasound Used? | Single Toggle | Yes / No | |
| PROCEDURE | DET_05 | Attempts | Single Toggle | 1 / 2 / 3 / 4 / 5 Or More | Not Free Numeric |
| PROCEDURE | DET_06 | Urine Characteristics | **Multi** Toggle | Blood-Tinged / Clear / Dark / Mildly Cloudy / Bloody / Cloudy / Foul-Smelling / Yellow | Multi-Select |
| POSTPROCEDURE MANAGEMENT | POST_01 | Completion | Single Toggle | Tolerated Well… / Tolerated With Difficulty / Terminated (…) | |
| POSTPROCEDURE MANAGEMENT | COM_01 | Comments | Text Area | — | |

**Selected Toggle Chrome:** Solid Medium-Dark Blue (`#005A9C`) Fill + White Text.

### Shared Modules (All Procedures)

| Module | Note / Form Section | Typical Fields |
|--------|---------------------|----------------|
| META (All Procedures) | PROCEDURAL INFORMATION | Location → Proceduralist → Assistant(s); Date / Time; Pre- / Postprocedure Diagnosis; Other Cascades Never Print “Other” |
| STD (All Procedures) | PREPROCEDURE / PROCEDURE | Medications Administered; Description Of Procedure; Findings; Implants / Devices; Estimated Blood Loss |
| CORE | Split Across Sections | Indication → PROCEDURAL; Consent / Time-Out / Prep / Anesthesia / Antibiotics → PREPROCEDURE; Specimens / Complications → PROCEDURE; Completion / Tolerance / Instructions / Follow-Up → POSTPROCEDURE (Cystostomy: Consent + Time-Out Only From CORE) |
| SEDATION | PREPROCEDURE PREPARATION | Sedation Type, Anesthesia, Local Anesthetic |
| CATH / URINE / SCOPE / … | PROCEDURE | Procedure-Specific Libraries |
| POSTPROC / COMMENTS | POSTPROCEDURE MANAGEMENT | Completion Narrative; Comments |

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
2. **Macro / SmartText:** Wire Toggles To Append Sectioned, Bold-Label Prose Into The Note (Right Pane Behavior). Prefer Epic-Native Note Generation Over Free-Text Only. Lead With Bold+Underlined **UROLOGY PROCEDURE NOTE**, Then The Five ALL CAPS Sections (**PATIENT IDENTIFICATION** With `@NAME@` / `@DOB@` / `@MRN@`, Then **PROCEDURAL INFORMATION**, **PREPROCEDURE PREPARATION**, **PROCEDURE**, **POSTPROCEDURE MANAGEMENT**) With **Field:** Answer Lines.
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
