# PassPair v2 Flow — GitHub Pages edition

A static, browser-only passport + fit-card workflow and Free Merger. Selected documents are processed locally in the browser; this site does not upload them.

## Publish
1. Create a **public** GitHub repository.
2. Upload the contents of this folder to the repository root. Keep `index.html`, `assets/`, and the documentation together.
3. Open **Settings → Pages**. Choose **Deploy from a branch**, `main`, and `/(root)`, then Save.
4. Share the Pages URL shown by GitHub after deployment.

The app shell and small runtime scripts load first. OCR data, the PDF worker, and Office rendering resources are fetched from this same site only when their features are used, then cached by the browser. Use the single-file HTML distribution for fully offline use; the Pages edition needs an internet connection to load its assets.

Do not use this public repository for personal passport/visa documents. Those are selected in the browser and are not uploaded by the app, but all repository source files are public. See `PassPair-v2-Flow-Notes.md` and `OFFICE-LICENSES.md`.
