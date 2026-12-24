# QCR consolidation - handoff

Written 24 December 2026.

## The problem

- Setu makes more than one QCR (Quote Comparison Report) design. The Opportunity screen builds one long-page PDF on the server. The Placement screen takes whatever file someone uploads, or releases a single insurer's own file.
- The server's template is not in this repo, so the report cannot be changed from the web app alone.
- The new design existed for one and three quotes only. Real content (long coverage lists, very long wording, long company names, missing logos or values) was not covered.

## The fix on this branch

1. **A layout for every count, one to five quotes**, with rules for real content (below).
2. **A working example of each, for every product, built from real Setu data.** The dev team can move the layout into the server template and check it against these pages.

The examples are **local dev only** (`import.meta.env.DEV`). Production screens, sending and the server PDF are unchanged.

### Open the examples

```bash
npm run dev:remote
```

Sign in as a Placement or Admin user, then open `http://localhost:5180/placement/qcr-examples`: a table of 52 products x 1 to 5 quotes, 260 links. A link looks like `/placement/qcr-example-DNO-3` (product code, number of quotes). Codes are in `src/pages/QcrExample/catalog.ts`.

The pages only read from the server. Nothing is created, sent or saved.

### Why it is built this way

| Decision | Why |
|---|---|
| Web pages, not a generated PDF | The PDF template is server code we do not have. HTML and CSS can be carried into a Chromium-printed template. |
| Dev-only route | These are samples, and some mix several opportunities. A client must never get one. |
| Real data only; gaps show "-" or "Awaiting quote" | Made-up coverage wording could be mistaken for an insurer's terms. |
| Coverage wording is read from existing QCR PDFs | The API has premium, cover, validity and free-text terms, but no coverage or deductible rows. |
| A fixed map from product ID to icon | So adding or removing a product never moves another product's icon. |
| Pages are measured, then filled | Coverage lists differ by product, so fixed page breaks would overflow. |
| Team photos and client logos are not committed | This repo is public and they are not signed off. |

### Where the data comes from, and its limits

| Data | Source |
|---|---|
| Products | `bimasetuProducts` in `/rfq-config` |
| Premium, cover, validity | Quotes on placement lines (stages 6 to 15) |
| GST and total premium | Setu's `gst` and `totalPremium`; if absent, 18% of the premium |
| Coverages, deductibles and other sections | The text of each line's newest readable QCR PDF |
| Your Details | The customer's answers on the line |

- Only **8 products** have quotes and wording on the dev server: DNO, PI, CGL, Cyber, WC, CAR, GPA, GHI. The other 44 show "Awaiting quote" in every slot.
- When one opportunity has too few insurers, quotes from other opportunities of the same product fill the rest. The page says so above the report. **Such a page is a layout sample, not a comparison anyone can act on.**
- The PDF reader is made for the server's current template. It is a stand-in: the server already has these rows as data, so the new template should use them and drop the reader (`pdfText.ts`, `pdfReport.ts`).
- Setu holds no **rate** or **stamp duty** figure. Those rows read "Not specified" unless a report file states them.
- A line the dev server cannot serve is skipped (line 16033 returns 500).
- On the dev server some QCR files are missing (OP-2557 and OP-2428 return 404), and OP-21190's newest file has no content, so an older one is used.

### Layout rules

| Case | Rule |
|---|---|
| 1 to 3 quotes | Portrait, 1440 x 2038 |
| 4 or 5 quotes | Landscape, 2038 x 1440; page 1 is the cover only |
| Page count | Flows with the content (the examples run up to 14 pages) |
| Row that does not fit | Moves whole to the next page |
| Row over 14 lines | Continues in a following row, so no row is taller than a page |
| Section heading | Never left alone at the foot of a page |
| Table pages (2 quotes and up) | The insurer strip repeats at the top |
| Insurers on the cover | Name and logo; no logo shows a placeholder box |
| Different cover amounts | Each quote shows its own; smaller ones are marked "(lower)" |
| Expiry | "First quote expires {date}" ("Valid till" for one quote) |
| One quote | Title is "Quotation for"; heading is "What Is Covered/Extensions" |
| Your Details | At most six fields; answers over 60 characters are left out |
| Company name over 34 characters | Smaller type |
| No coverage wording at all | The section says so |

### Premium section

Every report, one to five quotes, opens its table with **Premium**, ahead of the coverages.

| Row | Shows |
|---|---|
| Rate | The report file's figure, else "Not specified" |
| Net premium | Premium before GST |
| GST | Amount, with "(18%)" when it is 18% of the net premium |
| Stamp duty | The report file's figure, else "Not specified" |
| Total premium | Amount, then "including GST" |

- The section is never split over two pages. An insurer with no quote shows "-".
- On the cover and in the insurer strip, the net premium is large, with "{total} incl. GST" under it. "+ 18% GST" is no longer written anywhere, including inside an insurer's own wording, which is rewritten to "₹X (₹Y incl. GST)".

Checked on 24 December 2026: all 260 pages rendered with no content under a footer or off the page, no broken image, no overlapping quote columns, correct page numbers and the right quote count. For one Directors and Officers report, the first rows were compared with what the reader extracted: the values sit under the right insurer.

Not checked: printing to PDF, and browsers other than the Chromium one used for testing.

### Images kept out of the repo

`src/assets/qcr/private/` is git-ignored. Without it the examples still work: the "Trusted by" page is left out and the team page shows initials. To restore it, export these from Figma as PNG into that folder:

| File | What |
|---|---|
| `client-grid.png` | Client logos, node `4989:7138` |
| `backers.png` | Backers, node `4989:7591` |
| `tejas.png`, `rk.png`, `milind.png`, `umesh.png`, `shruti.png`, `manoj.png` | Team photos, from the team page, node `4989:7685` |

### Code

| Path | What |
|---|---|
| `src/pages/QcrExample/loadSources.ts` | Fetches quotes and report files |
| `src/pages/QcrExample/buildReport.ts` | Picks the quotes and lines up the rows |
| `src/pages/QcrExample/paginate.ts` | Page-break rules |
| `src/pages/QcrExample/ReportView.tsx`, `parts/`, `report.module.css` | The layout |
| `src/assets/qcr/` | Product icons, placeholders, logos |
| Small changes | `App.tsx` (route), `Layout.tsx` (breadcrumb), `theme/colors.ts` (`qcr` colours), `services/lines/index.ts` and `utils/getRestClient.ts` (read a report file) |

`npx vite build` succeeds. `npm run build` also runs `tsc -b`, which reports errors in other files, and `npm run lint` fails to load its config. Both need fixing separately.

## Figma nodes

File "BK Website 004", page `003.1-documents` (`2334:69489`). Ask the design owner for the link.

- **Build from:** section `4989:2682`, `qcr-v2 drafts (1 to 5 quotes, all cases)`. Page frames are named `qcr-v2-{n}-quotes/page-{nn}` (`1-quote` for one).
- **Original:** section `2356:87794` (`new-branding-quote-reports`). Left unchanged.

| Quotes | Orientation | Frames | Page frames |
|---|---|---|---|
| 1 | Portrait | 6 | `4989:2683`, `2952`, `3049`, `3110`, `3156`, `3715` |
| 2 | Portrait | 6 | `4989:3883`, `4309`, `4461`, `4609`, `4701`, `5260` |
| 3 | Portrait | 7 | `4989:5405`, `6124`, `6393`, `6642`, `6907`, `7126`, `7685` |
| 4 | Landscape | 10 | `4989:7830`, `8479`, `8820`, `9161`, `9478`, `9807`, `10148`, `10465`, `10770`, `11329` |
| 5 | Landscape | 10 | `4989:11474`, `12239`, `12651`, `13063`, `13447`, `13831`, `14243`, `14647`, `15017`, `15576` |

| Part | Node |
|---|---|
| Product icon set | `2334:70919` |
| Product variants page | `4991:4` |
| IRDAI lockup (parent) | `4989:6099` |
| Card artwork | `4989:5472` |
| Placeholder icons (Peetal DSL file, page "C003. Product Icons") | `4367:4` |

The v2 drafts are not signed off. Fonts: Instrument Serif (display), Anek Latin. Brand colours: `#4100cf`, `#ff7700`.

## How QCRs are made today

| Where | How |
|---|---|
| Opportunity screen | The server builds a PDF (printed by Chromium). It is one long page, not A4. |
| Placement screen | Someone uploads a file, or the single quote's own file is released as the QCR. |

The web app only picks quotes and opens the file:

- Send: `sendQcr` / `shareMoreQuotes`, and the PDF: `qcrPdfUrl`, in `src/services/lines/index.ts`
- Quote picker: `QcrModal` in `src/pages/LineWorkspace/components/QuoteModals.tsx`
- Placement draft and release: `QcrModal` in `src/pages/Placement/QuotesPanel.tsx`

**The PDF template is server code, which is not in this repo.**

The server's PDF already has: quote details, your details (insured name, business description, limit of indemnity), coverages, deductibles, territory and jurisdiction, exclusions, client logos, team and offices, legal text.

## Fix first

1. **A quote is missing from a sent PDF.** Dev, OP-22568 (Workmen's Compensation): the QCR was sent with two quotes (Magma HDI and ICICI), but the PDF text has only Magma HDI. ICICI is the selected quote. Cause not known.

## Left for the dev team

- **Server template.** Build the portrait and landscape layouts from the rules above. Placement's QCR should come from the same template, including a single quote (decided: not the insurer's own file).
- **Five quotes.** A QCR can have at most five. The Opportunity screen allows three (`MAX_QCR_QUOTES = 3`, picker text "three insurers"). The Placement screen has no limit, so it needs a cap of five.
- **Placement quotes need coverage and deductible rows.** Today they hold premium, cover, validity and free-text terms. The examples read "Label: value" lines from the terms, which is not enough for a real report.
- **Exclusions** have no design of their own. The examples draw them as one more section of the table.
- **Your Details** needs a chosen set of fields for each product.
- **Insurer logos.** The design uses one-colour purple logos. The web app's set (`src/assets/insurers`) is full colour, which the examples use. It has none for Care Health, IndusInd, Kotak, Niva Bupa, Universal Sompo or Premerica, and does not match the names "ITGI (Tokio)", "National" and "United".

## Product icons

52 products: 16 have their own icon, 36 share 28 placeholder icons.

**On the cover banner** the icon is drawn at its own size with its middle on the banner's bottom edge, so the banner cuts off its lower half (Figma `4989:3889`). Do not shrink it to fit. Figma has no cover for the placeholder icons, so they are scaled up to the same 360px minimum width.

**Product IDs** below are from `bimasetuProducts` in the `/rfq-config` response (dev server, 24 December 2026), not from the `products` list in the same response, which numbers products differently. Check that production uses the same IDs.

### Products with their own icon

Figma file "BK Website 004", component set `product.icon/final`. In the repo as `src/assets/qcr/icons/product-{ID}.svg`.

| ID | Product |
|---|---|
| 1 | Directors and Officers Insurance |
| 2 | Professional Indemnity Insurance |
| 3 | Commercial General Liability Insurance |
| 4 | Product Liability Insurance |
| 5 | Cyber Insurance |
| 6 | Crime Insurance |
| 7 | Workmen's Compensation Insurance |
| 8 | Fire Insurance |
| 9 | Contractor's All Risk Insurance |
| 10 | Erection All Risk Insurance |
| 11 | Contractor's Plant and Machinery Insurance |
| 13 | Fire Loss of Profit Insurance Policy |
| 14 | Machinery Loss of Profit Insurance |
| 15 | Machinery Breakdown Insurance |
| 28 | Office Package Insurance |
| 34 | Marine Insurance |

### Placeholder rule

- In the repo as `src/assets/qcr/placeholders/{colour}-{shape}.svg`; the map is in `src/pages/QcrExample/assets.ts`.
- The 28 placeholders are in the Peetal DSL Figma file, page "C003. Product Icons", section "Product Icons - Placeholder" (`4367:4`). Each is named `prod.icon-{colour}-{shape}`.
- **Logo number** is reading order: left to right, then top to bottom. Colours run primary, secondary, info, success, error, caution, special; shapes run 1 to 4. So Logo 1 is `primary-1`, Logo 7 is `special-1`, Logo 8 is `primary-2`, Logo 28 is `special-4`.
- **Product number** is 1 to 36: the products without their own icon, in ascending ID order.
- Product numbers 1 to 28 use Logo 1 to 28. Numbers 29 to 36 use Logo 1 to 8 again.
- **Store this as a fixed map from product ID to icon.** Do not work it out from list position at runtime, or adding or removing a product would move other products' icons.
- A new product, or an inactive one that is switched on, takes the next number (37 = Logo 9), whatever its ID. Never renumber. A retired product keeps its number, and a product that later gets its own icon leaves the others where they are.
- Test products (IDs 68 to 71) get no number.

### Placeholder map

| No. | ID | Product | Logo | Icon |
|---|---|---|---|---|
| 1 | 12 | Single Transit Policy | 1 | `prod.icon-primary-1` |
| 2 | 17 | Marine Open Policy | 2 | `prod.icon-secondary-1` |
| 3 | 20 | Group Personal Accident Insurance | 3 | `prod.icon-info-1` |
| 4 | 21 | Group Health Insurance | 4 | `prod.icon-success-1` |
| 5 | 22 | Errors & Omissions Insurance | 5 | `prod.icon-error-1` |
| 6 | 23 | Tech | 6 | `prod.icon-caution-1` |
| 7 | 24 | Miscellaneous | 7 | `prod.icon-special-1` |
| 8 | 25 | Motor Insurance | 8 | `prod.icon-primary-2` |
| 9 | 27 | Public Liability Insurance | 9 | `prod.icon-secondary-2` |
| 10 | 29 | Burglary Insurance (Property) | 10 | `prod.icon-info-2` |
| 11 | 33 | Fidelity Guarantee Insurance | 11 | `prod.icon-success-2` |
| 12 | 35 | Fintech Liability Insurance | 12 | `prod.icon-error-2` |
| 13 | 36 | Multimedia Liability Insurance | 13 | `prod.icon-caution-2` |
| 14 | 37 | Commercial Fire Package Insurance | 14 | `prod.icon-special-2` |
| 15 | 38 | Boiler and Pressure Plant Insurance | 15 | `prod.icon-primary-3` |
| 16 | 39 | Electronic Equipment Insurance | 16 | `prod.icon-secondary-3` |
| 17 | 40 | Money Insurance | 17 | `prod.icon-info-3` |
| 18 | 41 | Shopkeepers Insurance | 18 | `prod.icon-success-3` |
| 19 | 42 | Special Contingency Insurance | 19 | `prod.icon-error-3` |
| 20 | 43 | Industrial All Risk Insurance | 20 | `prod.icon-caution-3` |
| 21 | 44 | Excess Insurance | 21 | `prod.icon-special-3` |
| 22 | 45 | Gratuity Insurance | 22 | `prod.icon-primary-4` |
| 23 | 48 | Event Insurance | 23 | `prod.icon-secondary-4` |
| 24 | 49 | Commercial Vehicle Insurance | 24 | `prod.icon-info-4` |
| 25 | 50 | Carriers Legal Liability Insurance | 25 | `prod.icon-success-4` |
| 26 | 52 | Burglary Insurance (Others) | 26 | `prod.icon-error-4` |
| 27 | 53 | Health Insurance | 27 | `prod.icon-caution-4` |
| 28 | 57 | Pet Insurance | 28 | `prod.icon-special-4` |
| 29 | 58 | Travel Insurance | 1 | `prod.icon-primary-1` |
| 30 | 60 | Directors & Officers Insurance for Startups | 2 | `prod.icon-secondary-1` |
| 31 | 61 | PI Insurance for Chartered Accountants | 3 | `prod.icon-info-1` |
| 32 | 62 | PI Insurance for Lawyers | 4 | `prod.icon-success-1` |
| 33 | 64 | PI Insurance for Engineers | 5 | `prod.icon-error-1` |
| 34 | 65 | General Liability Insurance for Small Business | 6 | `prod.icon-caution-1` |
| 35 | 66 | General Liability Insurance for Healthcare | 7 | `prod.icon-special-1` |
| 36 | 73 | Public Offering of Securities Insurance (POSI) | 8 | `prod.icon-primary-2` |

## Content corrections for the design

- Legal text: use the disclaimer on bimakavach.com, as the examples now do (`content.ts`). Compared with it, the server PDF's text lacks the CIN, registered office and phone lines, and has an extra "acts solely as an insurance broker" paragraph that the website does not show. The design still shows an older "Valid till" date.
- The website's first disclaimer line repeats the company name ("CIN- BimaKavach Insurance Broking Pvt. Ltd. CIN:"). The examples write it once; the website needs the same fix.
- "Principle Officer" should be "Principal Officer" (also wrong in today's PDF).
- "Deductables" should be "Deductibles" (single-quote design).
- Sample content is mixed up: the Workmen's Compensation sample shows Directors and Officers coverages. In the three-quote design, some logos do not match their names, and the cover lists different insurers from the comparison table. The single-quote design repeats some rows.
