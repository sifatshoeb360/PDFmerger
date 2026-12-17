# PassPair v2 Flow — release notes

## Distribution formats
- `PassPair_v2-Flow.html` is the single-file offline distribution. It works directly from disk and bundles its runtime resources.
- `PDFmerger-GitHub-Pages.zip` is the professional multi-page static-hosting edition branded PDFmerger: the clickable header wordmark returns to `index.html`, which is the home page; `merger.html` and `passport-fitcard.html` are dedicated tool pages. Both reuse scripts/styles/engines in `assets/`. OCR/PDF-worker payloads load only when needed; Office renderer payloads load only when an Office file is selected. GitHub Pages/browser cache can reuse shared assets. The hosted edition needs internet to retrieve them; selected documents remain on-device. SVG favicon and visible developer credit are included.

## Free Merger
- Double-click a page thumbnail to open a full-window, high-resolution preview. Use Ctrl + mouse wheel over the page to zoom without zooming the whole browser, or use the +/− buttons. The viewer also includes fit, previous/next page navigation, keyboard arrows, and Escape to close. The merged output and existing logo/favicon are unchanged.
- The merger shows a live source-file count and total page count in the add-files panel. Multi-page PDFs count as one source file; every page is counted separately. Adding more files, removing pages, or clearing the list refreshes the display.
- Supported inputs: PDF; JPG/JPEG, PNG, WebP, BMP, GIF; and modern Office formats DOCX, XLSX, PPTX.
- Office files render locally in the browser into image-based PDF page previews, then merge with other PDF/image pages. The unchanged Office source file is embedded as an attachment in the output PDF so the editable original is retained.
- XLSX: every worksheet is included, including hidden sheets; worksheets are split into readable preview blocks. The merger enforces a 25 MB limit per Office file and a maximum of 250 Office preview pages per merge. Legacy `.doc`, `.xls`, and `.ppt` are not supported.
- Office previews are not native, searchable PDF text. Complex layout, formulas/charts, fonts, or unsupported OOXML features may render differently from Microsoft Office. Review the page thumbnails and output before relying on it; the attached source remains unchanged.
- GIF uses the first browser-decoded frame. Original PDF pages are copied, not rasterized. Office rendering resources are bundled in the single HTML and loaded only when an Office file is selected; no network request is needed for conversion.
- **Sandboxed-preview limitation:** Some embedded previews place this HTML in an opaque-origin sandbox that blocks the Office renderer's Web Worker. In that environment, Office conversion cannot run. Download the self-contained HTML and open it directly in current Chrome/Edge (not inside the sandboxed preview), then add the Office file again. The app detects the Worker error and shows this workaround; ordinary PDF/image merging remains available in the embedded preview.

## OCR improvement
- Name/father-name OCR now scans both page halves of the aligned spread and extracts values from recognized field labels (Name/Father's Name/Surname/Given Name), instead of assuming fixed text-line positions. Spacing-only variants in a name can match after normalization, while different words remain flagged. MRZ reading now tries a narrow bottom strip first, widens it when dates are missing, and compares all orientations before selecting the best checksum-valid result. A single unambiguous DOB/expiry is retained only when that MRZ field's check digit validates; conflicting reads remain unconfirmed. The passport page shows capture guidance for a flat, upright, sharp, glare-free spread.
- This improves coverage but does not guarantee correct OCR for blurred, skewed, low-resolution, or damaged scans. Review every flagged value against the source document.

## Flow and OCR safeguards
- Retains the three-stage Passport + Fit card flow, Bangla/English UI, OCR/MRZ checks, and filename-based matching.
- Output order is near the top, with optional settings kept under Advanced. After rows are loaded, **Apply order to loaded rows** applies the number list to the visible batch; edit and apply it again as often as needed, including after adding files. ↑/↓ controls also reorder a passport together with its matched fit card. Reordering changes only sequence; it does not OCR or reprocess files. Applied/manual row order takes precedence over the optional number list for PDF and Excel export until Apply is pressed again.
- When files are added later, only newly added passport pages are processed; existing OCR results stay intact, and newly added fit cards do not trigger passport OCR again. To intentionally reread existing passports, check the reread option and run Add files & match with no new files selected. This does not lower OCR quality or bypass checks.

## Verification
- JavaScript syntax checks passed.
- Browser-tested offline DOCX, XLSX (including a hidden worksheet), and PPTX load/render and merge. A four-page output PDF was verified to include the three unchanged source Office files as PDF attachments; no browser JavaScript errors occurred.
- Existing image-format smoke test merged WebP, BMP, and GIF into a three-page PDF.
- Passport/OCR validation remains as previously recorded in this folder's prior test notes; Office rendering does not change the OCR code path.

## File and license
`PassPair_v2-Flow.html` is the self-contained offline app. The Office parser/viewer is `@silurus/ooxml` v0.91.0 (MIT); its license and third-party notices are included in the HTML and release archives. Office conversion is on-device; selected files are not uploaded.
