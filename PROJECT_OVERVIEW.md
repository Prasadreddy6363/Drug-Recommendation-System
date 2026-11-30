# DrugGenius Project Overview

## What the project does

DrugGenius is a Flask web app for organizing symptoms and preparing a printable visit summary. It also provides a searchable Indian medicine catalogue and embeds a Botpress chatbot. It is an educational reference tool; it does not diagnose illness, prescribe medicines, or calculate personal doses.

## Main features

- Browse and filter symptoms, then create a visit summary for a healthcare professional.
- Search medicine brands, ingredients, and manufacturers in the bundled catalogue.
- Review a small set of generic medicine references associated with selected symptoms.
- Open the embedded Botpress webchat for conversational medicine guidance.
- Print or save a visit summary from the browser.

## Technology used

| Part | Technology | Role |
| --- | --- | --- |
| Web server | Python and Flask | Serves the homepage and medicine search API. |
| Frontend | HTML, CSS, and JavaScript | Renders the pages, filters symptoms, submits searches, and builds the visit summary. |
| Catalogue index | SQLite with FTS5 | Creates a local full-text index for fast medicine searches. |
| Medicine catalogue | Indian Medicine Dataset CSV | Provides product names, ingredients, manufacturers, forms, and pack details. |
| Symptom references | JSON, based on India NLEM and NHM materials | Maps a limited set of symptoms to general generic-medicine references. |
| Chatbot | Botpress Webchat | Embeds the published Botpress bot in the site. Its conversation flow is managed in Botpress. |
| WSGI server | Gunicorn | Listed for deployments on supported Linux hosting platforms. |

PostgreSQL is not used by the current app. SQLite is included with Python, and the medicine search index is created locally on the first catalogue search.

## How a medicine search works

1. Flask serves `templates/index.html` and the static CSS and JavaScript files.
2. The browser sends the search text to `/api/medicines`.
3. On the first search, Flask imports the CSV into an SQLite database under the ignored `instance/` directory and builds an FTS5 index.
4. SQLite searches product names, manufacturers, and ingredients, then Flask returns matching records as JSON.
5. The browser displays the product details. Catalogue matches are lookups, not treatment recommendations.

The CSV contains about 253,973 product records and is stored at `static/data/indian_medicine_catalog.csv`. A smaller reference file, `static/data/indian_medicines.json`, contains three generic-to-symptom entries. Dataset rows may be incomplete or outdated; verify details with the medicine package and a qualified healthcare professional.

## How the symptom summary works

The browser gathers the checked symptoms and any patient details entered on the form. JavaScript matches selected symptoms against the small JSON reference list and renders a visit summary in the page. The name and other form details are assembled client-side; they are not submitted to Flask by the summary form. The summary can be printed or saved through the browser.

## Local setup

Requirements: Python 3.9 or later and the project files. No separate PostgreSQL server is required.

```powershell
cd C:\Users\Prasad\DrugGenius
python -m pip install -r requirements.txt
python app.py
```

Open <http://127.0.0.1:5000> in a browser on the same computer and leave the PowerShell window running. The first medicine search can take a few seconds while the local SQLite index is built.

## GitHub Pages hosting

The workflow in `.github/workflows/pages.yml` builds and deploys the static site from `main`. Before the first deployment, select **GitHub Actions** under the repository’s **Settings → Pages → Build and deployment → Source**. A push to `main` starts deployment; the live URL appears in Pages settings and the Actions deployment. `scripts/build_pages.py` renders the Flask homepage and generates a compressed search index from the bundled CSV. On Pages, medicine searches run in the browser because Pages cannot execute Flask or SQLite. Local Flask runs continue to use their SQLite full-text index.

## Important boundaries

- Symptom selections do not identify a diagnosis or determine which medicine is appropriate.
- The catalogue does not provide validated, individualized dosing guidance.
- Follow the exact product leaflet or clinician’s prescription and consult a doctor or pharmacist for advice.
- Botpress is an external hosted chatbot; its flow, prompts, and data handling are configured in Botpress.
