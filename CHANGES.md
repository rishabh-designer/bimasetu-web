# BimaSetu UI Changes — Develop vs Production

Compare against: https://bimasetu-dev.bimakavach.com/login (same credentials work on both)

---

## 1. Payment Desk (`/payment-desk`)

**Login as:** Gopi Solia — `gopi.solia@bimakavach.com`

### Table layout
| | Original | Develop |
|---|---|---|
| Container | Plain `<table>` with antd default styling | CSS grid with `squircle` header (rounded 12px), `bg-side-bar` header background |
| Rows | Standard table rows | `hover:shadow-glow` hover glow effect, `border-hairline` separators |
| Spacing | Antd cell padding | Custom grid column widths with `min-w` constraints |

### Columns
- **Owner + Raised combined** — original had separate Owner and Raised columns; now merged into "Owner - Raised" to free space
- **Actions column added** — new rightmost column holding the action buttons (previously they floated inline)
- **Opportunities cell** — OP code and product name now on separate lines (original: single line, often truncated)

### Insurer cell
- **Original:** Plain text insurer name (e.g. "ICICI")
- **Develop:** Insurer logo image (`h-6 w-auto`), same as Shubh's renewal tables; falls back to text if no logo found

### Secondary cell content → Tooltips
All secondary/detail text has been moved off the cell surface into **hover tooltips**:

| Cell | Original (always visible) | Develop (hover to see) |
|---|---|---|
| Request | Switch reason shown below OP code | Tooltip on OP code: "Switched: `<reason>`" |
| Client | Email + phone shown below business name | Tooltip on business name link |
| Client | "PAN and GST: on the account (KYC)" shown below | Same tooltip, second line |
| Opportunities | Product name shown below OP code | Tooltip on OP code link |
| Insurer | Branch shown below insurer name | Tooltip on insurer logo/name |
| Status | Q&A text shown below chip | Tooltip on status chip |

---

## 2. Post Payment Desk (`/post-payment-desk`)

**Login as:** Gopi Solia — `gopi.solia@bimakavach.com`

### Table layout
- **Original:** Plain `<table>` matching the Payment Desk original style
- **Develop:** Same RenewalTable grid restyle as Payment Desk — squircle header, `bg-side-bar` header, `hover:shadow-glow` rows

---

## 3. Team Home — Stage Groups (`/team`)

**Login as:** Chaitali Bhattacharya — `chaitali@bimakavach.test`

### Stage group cards
| | Original | Develop |
|---|---|---|
| Label | Plain text header | `WaitingChip` colored pill that hugs content width (purple for BK, yellow for Client, orange for Insurer) |
| Count | Standard font size | Large `text-[28px] font-bold` number |
| Breakdown | Detailed text rows | Tiny faint lines (`text-[11px] text-side-faint`) showing the sub-counts |
| Card style | Default card/box | Matches Shubh's `RenewalNumbers` card — same visual weight |

---

## 4. Accounts Table (`/accounts`)

**Login as:** Any account with Accounts access

### RM / Owner column
- **Original:** Plain text name (e.g. "Aditya Shrivastava")
- **Develop:** `Avatar` component (size `md` = 24px circle with initials) placed before the name

---

## 5. Account 360 (`/accounts/:id`)

**Login as:** Any account with Accounts access → open any account

### Main card wrapper
- **Original:** Wrapped in a `Card` component with visible border and padding
- **Develop:** Plain `<div>` — no border, no box — card content sits flush

### Provisional / warning callout
- **Original:** `antd Alert` component (default antd warning styling — yellow bar with icon)
- **Develop:** Custom compact warning callout matching the design system style (consistent with other callouts in the app)

---

## 6. KYC Modal (inside Account 360)

**Login as:** Any account with KYC access → open account → click KYC

### Upload zones
- **Original:** `antd Upload.Dragger` — antd's default dashed-border drag area with Upload icon and default text
- **Develop:** Custom styled upload zones with:
  - Brand purple (`#4100CF`) dashed border and icon (via inline style to guarantee color rendering)
  - "Click or drag file" label in brand color
  - File type hint in muted grey
  - Hover state: `hover:bg-purple-50` tint
  - Uploaded file shown as a row with filename + remove button

---

## 7. Booking Form Modal (BkL1FormModal)

**Login as:** Any pre-sales or RM role → open an opportunity → click Book / Start form

### Product select (CHOICE branch)
- **Original:** `antd Select` dropdown
- **Develop:** `FieldSelect` from the design system — consistent with other selects in the app, with inline search

### FieldSelect dropdown behavior
- **Original (antd):** Dropdown appended inside the modal DOM, can shift modal height
- **Develop:** Dropdown portaled to `document.body` via `createPortal` — no layout shift when dropdown opens; `position: fixed` with JS-calculated coordinates

### Progress bar
- **Original:** Narrow progress bar, percentage shown separately
- **Develop:** 240px wide; inline `XX%` text at the right end of the bar

### Yes/No questions (CHIPS type)
- **Original:** Half-width (single column)
- **Develop:** Full-width (`col-span-2`) — takes the whole form row

### Modal title area
- **Original:** Title text only
- **Develop:** Title on first line; second line has an amber `Chip` (with User icon) showing the account name, then the product name text — subtitle row sits below the title with `gap-3`

---

## 8. Quote Confirmation (Prices) Modal

**Login as:** RM role → open opportunity in Quoted stage → review prices

### Modal style
- **Original:** `antd Modal.confirm()` — antd's built-in confirm dialog with antd buttons
- **Develop:** Custom modal matching the POC tab style — `Modal` from design system, `Button` footer with design system variants (primary + ghost)

### Info callout
- **Original:** `antd Alert` (info/warning theme — blue or yellow)
- **Develop:** Custom compact callout with success/green theme

### Radio option label
- **Original:** Single-line label
- **Develop:** Two stacked lines — primary label on top, secondary hint below

---

## 9. QCR Table Checkboxes

**Login as:** RM role → open opportunity → QCR stage

### Row selection
- **Original:** `antd` row-selection checkboxes (antd's built-in table selection)
- **Develop:** `Checker` component from the design system — consistent with other checkboxes in the app

---

## 10. Sidebar — Home nav active state

**Login as:** Any pre-sales executive, RM, or CS role

### Home highlight
- **Original:** "Home" sidebar item not highlighted/active when on the home page for these roles (bug — the nav path didn't match)
- **Develop:** Home correctly shows as selected/active; fixed by splitting the nav item into two entries (one per route pattern)

---

## 11. New Opportunity Button

**Login as:** Any role with Opportunities access

### Size on Account 360
- **Original:** Button always rendered at small (`sm`) size
- **Develop:** `size` prop exposed (default `sm`); Account 360 inline placement uses `size="md"` for better visual weight

---

## 12. SidebarBot (the mascot)

### Click animation
- **Original:** No click feedback
- **Develop:** Random click animation chosen from 8 options (bounce, spin, wiggle, etc.)

### Hover animation
- **Original:** Static
- **Develop:** Subtle hover animation (`softSmile`, `curiousTilt`) with cooldown — doesn't repeat immediately

---

## 13. Infrastructure

### `.gitignore`
- Added `.env*.local` — prevents dev credential files (`.env.development.local` etc.) from being accidentally committed

---

*Last updated: 2026-12-18*
