# QCR consolidation - handoff

Written 24 December 2026. Goal: replace the different QCR (Quote Comparison Report) designs with one.

This branch (`QCR-Fix`) has **no QCR code changes yet**. This note is the brief for the work. The branch is cut from `feature/ui-polish-v2`, so it also carries the UI polish and placement case changes.

## The target design

Figma file "BK Website 004", node `2356:87794` (`new-branding-quote-reports`). Ask the design owner for the link.

- Two versions: **multiple quotes** and **single quote**, six A4 pages each (1440 x 2038 frames).
- Page 1: cover, quote details, your details, start of coverages.
- Pages 2-4: coverages (one column per insurer), then deductibles.
- Page 5: client logos and backers. Page 6: team, offices, legal text.
- Fonts: Instrument Serif (display), Anek Latin. Brand colours: `#4100cf`, `#ff7700`.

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

## To decide or build

- **Number of insurers.** The design and the Opportunity screen allow three (`MAX_QCR_QUOTES = 3`). The Placement screen has no limit. "Up to five" was mentioned but is not confirmed.
- **Placement quotes** have no coverage or deductible rows in the app, only premium, sum insured, validity and free-text terms. The design needs those rows.
- **One design everywhere.** Placement uploads will keep producing other layouts unless the server generates that QCR too.
- **Single quote.** Decide whether the single-quote design replaces releasing the insurer's own file. The design says "Quotation for"; today's PDF says "Quote Comparison Report for".
- **Page breaks.** Coverage lists differ by product, so pages must flow. A row is already cut off on page 1 of the design.
- **Expiry.** "Quotes expire in 30 Days" goes stale in a saved PDF. Consider printing the earliest valid-until date.
- **Your Details.** The fields differ by product in the design (workers, jurisdiction and so on). Each product needs its own mapping.

## Assets

- **Insurer logos.** The design uses one-colour purple logos. The web app's set (`src/assets/insurers`) is full colour, has none for Care Health, IndusInd, Kotak, Niva Bupa, Universal Sompo or Premerica, and does not match the names "ITGI (Tokio)", "National" and "United".
- **Product artwork.** Icons exist for 16 products only (not in this repo; ask the design owner).
- **Team photos and client logos** need sign-off. This repo is public, so do not commit them here.

## Content corrections for the design

- Legal text: use the wording in the server's current PDF (perpetual registration). The design still shows an older "Valid till" date.
- "Principle Officer" should be "Principal Officer" (also wrong in today's PDF).
- Sample content is mixed up: some logos do not match their names, and the Workmen's Compensation sample shows Directors and Officers coverages.
