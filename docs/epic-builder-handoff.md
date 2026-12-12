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
4. **Next (All Procedures):** Staff / setting fields **with no standalone section header** (same pattern as Procedure name). Order: **Location of Procedure** (MSH / MSSN / MSW / Ambulatory / Other + Free Text) → **Performed by** → **Assistant(s)** (None / Other + Names) → **Date of Procedure** (native date selector) → **Time of Procedure** (native time selector).
5. **Then:** **Consent** And **Time-Out** (Then Remaining CORE Prep Where Applicable), Then Procedure-Specific Fields. CORE Post-Procedure Fields Stay After Procedure-Specific Content. Cystostomy Uses Consent / Time-Out + Sedation (No Separate Date / Authorizing / Provider Header Row).
6. Click Toggle/Pill Options; **My Note** Updates Immediately. Selecting **Other** Opens A Cascade Text Field; The Note Prints The Typed Value (**Never** The Word “Other”).

### My Note Format (Required)

1. Title Line: **UROLOGY PROCEDURE NOTE** — Bold **And** Underlined.
2. **Blank Line**, Then Header Lines (Not Nested Under A Section):  
   `Patient Name: @NAME@` · `Date of Birth: @DOB@` · `MRN: @MRN@` · `Procedure: <selected>` · Then Staff / Setting Answers In The Same Header Style (Location / Performed by / Assistant(s) / Date / Time).  
   Colon After Every Field Label. **Single-Paragraph Spacing** Between Lines.
3. **Blank Line** Before Each Standalone Subsection Header. Each SmartForm **Section** Appears As A Bold Heading (Matching Form Sections).
4. Under Each Section, Indented Lines: **Field:** (Bold, With Colon) + Answer (Non-Bold). No Italics In The Mock UI Or Note.

Example Shape:

```
UROLOGY PROCEDURE NOTE

Patient Name: @NAME@
Date of Birth: @DOB@
MRN: @MRN@
Procedure: Cystostomy
Location of Procedure: MSH
Performed by: Michael Gorin, M.D.
Assistant(s): None
Date of Procedure: 12/12/2026
Time of Procedure: 09:30

Consent and Time-Out
  Consent: Written
  Time-Out: Performed

Sedation
  Sedation Type: Moderate Sedation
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
| Consent and Time-Out | CORE_02–03 | Consent / Time-Out | Single Toggle | Written… / Performed… | After Staff / Setting On Every Procedure |
| Sedation | SED_01 | Sedation Type | Single Toggle | None / Anxiolysis / Moderate Sedation / Deep | My Note Field Line Under Sedation Section |
| Sedation | SED_02 | Anesthesia | Single Toggle | None / General | |
| Sedation | SED_03 | Local Anesthetic | Single Toggle | None / Topical Application / Local Infiltration | |
| Procedure Details | DET_01 | Complexity | Single Toggle | Simple / Complex | |
| Procedure Details | DET_02 | Catheter Type | Single Toggle | Foley / Pediatric Feeding Tube / Robinson | |
| Procedure Details | DET_03 | Catheter Size | Single Toggle | 6 Fr … 24 Fr | |
| Procedure Details | DET_04 | Ultrasound Used? | Single Toggle | Yes / No | |
| Procedure Details | DET_05 | Attempts | Single Toggle | 1 / 2 / 3 / 4 / 5 Or More | Not Free Numeric |
| Procedure Details | DET_06 | Urine Characteristics | **Multi** Toggle | Blood-Tinged / Clear / Dark / Mildly Cloudy / Bloody / Cloudy / Foul-Smelling / Yellow | Multi-Select |
| Post-Procedure Details | POST_01 | Completion | Single Toggle | Tolerated Well… / Tolerated With Difficulty / Terminated (…) | |
| Comments | COM_01 | Comments | Text Area | — | |

**Selected Toggle Chrome:** Solid Medium-Dark Blue (`#005A9C`) Fill + White Text.

### Shared Modules (All Procedures)

| Module | Section Title In Mock | Typical Fields |
|--------|----------------------|----------------|
| META (All Procedures) | *(No Section Header — Header-Style Lines)* | Location → Performed by → Assistant(s) (None / Other + Names); Native Date / Time Selectors; Other Cascades Never Print “Other” |
| CORE (Prep First) | Procedure Preparation and Outcome | Indication, Consent, Time-Out, Position, Prep, Anesthesia, Antibiotics (Cystostomy: Consent + Time-Out Only) |
| CORE (Post Last) | Post-Procedure Details | Completion, Tolerance, Complications, Specimens, Instructions, Follow-Up |
| CATH | Catheter Characteristics and Placement | Size, Material, Tip, Lumens, Difficulty, Attempts, Outcome, Balloon, Securement, Drainage |
| URINE | Urine Findings | Return, Volume, Color, Clarity, Contents, Testing |
| SCOPE | Cystoscopic Findings | Urethra / Prostate / Bladder / Lesion Findings |
| FLOW / IMAGE / DRUG / LESION | As Named | Procedure-Specific |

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
2. **Macro / SmartText:** Wire Toggles To Append Sectioned, Bold-Label Prose Into The Note (Right Pane Behavior). Prefer Epic-Native Note Generation Over Free-Text Only. Lead With Bold+Underlined **UROLOGY PROCEDURE NOTE**, Then `Patient Name: @NAME@` / `Date of Birth: @DOB@` / `MRN: @MRN@` / `Procedure: …`, Then Sections With **Field:** Answer Lines.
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
4. Any Procedures To **Exclude** From Phase 1 Epic Build? (Five Sticky Notes On Catheter **Procedure** Pick Say Only “Remove This Procedure” With No Per-Option Target — Confirm Which Five.)
5. Who Is The Epic Builder Contact, And Should Sticky-Note Review Stay Open During Build Or Freeze After Sign-Off?
