AI-102 One-of-a-Kind Portal (v2: data-driven)

How it works
- index.html loads data/manifest.json for domains + lessons.
- Each lesson is stored as data/lesson-XX.json (topics + content).
- Topic content is optional; if missing, the UI shows an authoring template you can copy.

Run locally
- Option 1: VS Code Live Server extension
- Option 2: Python server:
  python -m http.server 8000

Deploy
- Upload the folder to GitHub Pages / Cloudflare Pages.
- Ensure /data/ is deployed next to index.html.


## Glossary tooltips
- Edit `data/glossary.json`.
- Wrap any term in content with `[[Term]]` to enable hover popup.
