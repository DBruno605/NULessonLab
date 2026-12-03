# Neumann Lesson Lab

A static site: no build step and no server needed.

## Deploy to Vercel

Either:
- **Drag and drop:** in Vercel, Add New > Project, then deploy this folder; or
- **Command line:** from inside this folder run `npx vercel` (first time) and `npx vercel --prod` to publish.

Framework preset: Other. Build command: none. Output directory: `.` (this folder).

## Notes
- Builder: `/index.html`. Student view: `/play.html#L=...` (links come from Preview or Share).
- Paper kit: `/paper.html#L=...` (opened from the Paper kit button or any annotation card).
- The `api/*` calls (Claude drafting, Canvas grade pass-back) are not included, so those options stay switched off. Lessons save in each browser.
- Students turn work in as a PDF: on the finish screen they type their name, tap "Download my work as a PDF", and upload the file to a Canvas assignment set to accept file uploads. The PDF tool (jsPDF) is bundled in vendor/, so nothing extra to set up.
