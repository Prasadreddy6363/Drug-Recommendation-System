# DrugGenius

DrugGenius is a lightweight symptom organizer that helps people prepare for a conversation with a healthcare professional. It does not require an account or database.

**Live site:** [https://prasadreddy6363.github.io/Drug-Recommendation-System/](https://prasadreddy6363.github.io/Drug-Recommendation-System/)

## Features

- Search symptoms and browse them by category.
- Record basic visit details, symptom duration, and self-reported severity.
- Create a printable symptom summary.
- Review general medication reference entries associated with selected symptoms.
- Use the embedded Botpress chatbot for conversational medicine guidance. Its conversation flow is managed in Botpress; the website embeds the published bot.

The large brand catalogue is `static/data/indian_medicine_catalog.csv` (about 44.9 MB; 253,973 records). It is bundled with the project, so no separate download or Python dataset package is needed. The first catalogue search builds a local SQLite full-text index in the ignored `instance/` folder and may take a few seconds.

The smaller `static/data/indian_medicines.json` file contains the limited generic-to-symptom reference matches. It draws from India's [NLEM 2022](https://cdsco.mohfw.gov.in/opencms/resources/UploadCDSCOWeb/2018/UploadPublic_NoticesFiles/reportnlem2022.pdf) and [National Health Mission guidance](https://nhm.gov.in/index4.php?lang=1&level=0&lid=834&linkid=530). The large catalogue supports searching brand, ingredient, and manufacturer. Its brand matches do not establish that a product is safe, current, or appropriate for a symptom. Treat results as lookup references, not prescriptions or clinical decision support.

The catalogue is from the [Indian Medicine Dataset](https://github.com/junioralive/Indian-Medicine-Dataset), which lists 253,973 products and provides an MIT license. Its rows may be incomplete or outdated; verify product details against the package and a qualified healthcare professional.

Medication entries are educational references only. DrugGenius does not diagnose conditions or provide personalized treatment advice. Consult a doctor or pharmacist before taking medication.

## Run locally

```powershell
python -m pip install -r requirements.txt
python app.py
```

Open <http://127.0.0.1:5000> in your browser.

## Publish on GitHub Pages

The included GitHub Actions workflow builds and deploys a static copy whenever a commit reaches `main`. The build renders the Flask template, packages the frontend assets, and compresses the medicine catalogue for browser-side search. GitHub Pages cannot run Flask or SQLite, so this hosted copy searches in the browser; local Flask runs continue using SQLite.

For the first deployment, open the repository’s **Settings → Pages**, set **Build and deployment → Source** to **GitHub Actions**, and push to `main` (or start **Deploy DrugGenius to GitHub Pages** from the Actions tab). The public URL appears in Pages settings and the successful Actions deployment.
