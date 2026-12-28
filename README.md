# QR Studio

A local-first static QR and Code 128 barcode generator for keyboard-wedge scanners. No backend, telemetry, stored user inputs, or external runtime dependencies.

## Use it

Open index.html or host this folder at the root of a GitHub Pages branch.
- Choose QR Code (2D, Unicode) or Barcode (Code 128, ASCII only). Both support embedded Tab and Enter; Code 128 is limited to 600 encoded modules for print readability.
- Login: username and password separated by an ASCII Tab (0x09), no trailing keystroke by default.
- Box: length, height, breadth in that order. Optional display label is not encoded.
- Custom: add/remove fields and choose a separator and optional suffix.
- Bulk: CSV, TSV, or XLSX (up to 200 rows / 30 columns / 5 MB). First column can be a display label. Preserve leading zeros in Excel by formatting values as text before entering them; .xlsx cells with numeric formatting may not retain display-only leading zeros.
- Export any individual code as PNG, SVG, or PDF. Bulk: ZIP of PNGs or an A4 PDF sheet (12 QR codes or 7 barcodes per page).
- Always test dummy values in the actual target form. Tab routing depends on scanner and app behavior; some scanners append an Enter suffix on their own.

**Security:** A login QR contains both credentials in plain text and may be decoded by anyone who sees it. Only generate credentials you are authorized to use. Do not distribute or print actual credentials without workplace permission. Inputs remain in browser memory until cleared or the page is closed; downloads remain on your device. The public source files contain no real credentials. Use the Clear all control to erase the current preview.

## Third-party software

Local browser distributions of qrcode-generator, jsPDF, ExcelJS, JSZip, and JsBarcode Code 128 are included. Their license notices are preserved in THIRD_PARTY_NOTICES.txt. No CDN calls are made. GitHub Pages may provide static hosting logs; the app makes no user-data requests.
