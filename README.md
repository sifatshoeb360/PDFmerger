# PDFmerger — GitHub Pages website

A static multi-page browser app branded **PDFmerger**. The logo in the header of each tool page links back to `index.html`. `index.html` is the home page; the tools have dedicated pages:
- `merger.html` — PDF/image/Office merger (double-click a page to open the large preview; Ctrl + mouse wheel zooms the document)
- `passport-fitcard.html` — passport and fit-card matching

Both pages use shared files under `assets/`. The OCR/PDF engines and Office renderer resources are loaded from the same shared asset folder only when their features need them; normal browser cache can reuse shared files across pages. The GitHub Pages version needs an internet connection to fetch these assets. The downloadable single-file version remains the offline option. Selected documents stay in the browser and are not uploaded.

## Publish to GitHub Pages
1. Create a **public** repository (for example, `pdfmerger`).
2. Upload the contents of this folder to the repository root. Do not omit `assets/` or its subfolders.
3. Commit the files.
4. Open **Settings → Pages** and choose **Deploy from a branch → `main` → `/(root)` → Save**.
5. Once deployment finishes, share the URL shown by GitHub. The home page links to both tools.

Keep `index.html`, `merger.html`, `passport-fitcard.html`, and the `assets/` folder together at the repository root. Do not place them inside an extra nested folder.

See `PassPair-v2-Flow-Notes.md` and `OFFICE-LICENSES.md` for feature notes and notices. The code repository is public; never commit real passport, visa, or flight documents.
