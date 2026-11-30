const homepage = document.getElementById('homepage');
const recommendationPage = document.getElementById('recommendation-page');
const result = document.getElementById('result');
const symptomForm = document.getElementById('symptomForm');
const recommendationDiv = document.getElementById('recommendation');
const symptomSearch = document.getElementById('symptomSearch');
const symptomSearchEmpty = document.getElementById('symptomSearchEmpty');
const medicineSearch = document.getElementById('medicineSearch');
const medicineCards = document.getElementById('medicineCards');
const medicineSearchStatus = document.getElementById('medicineSearchStatus');
const includeDiscontinued = document.getElementById('includeDiscontinued');
const loadMoreMedicines = document.getElementById('loadMoreMedicines');
let indianMedicines = [];
let medicineDatasetReady = false;
let catalogOffset = 0;
let catalogTotal = 0;
let catalogTimer;
let catalogRequest = 0;
let staticCatalogPromise;

async function searchCatalog(params) {
    try {
        const response = await fetch(`api/medicines?${params.toString()}`);
        if (response.ok) return await response.json();
    } catch (error) {
        // GitHub Pages has no Flask API; fall back to its generated static index.
    }
    if (!staticCatalogPromise) {
        staticCatalogPromise = fetch('static/data/medicine_index.json.gz')
            .then(response => {
                if (!response.ok) throw new Error('The static medicine catalogue could not be loaded.');
                if (!('DecompressionStream' in window)) throw new Error('This browser cannot open the compressed catalogue.');
                return response.body.pipeThrough(new DecompressionStream('gzip')).getReader();
            })
            .then(async reader => {
                const chunks = [];
                while (true) {
                    const { value, done } = await reader.read();
                    if (done) break;
                    chunks.push(value);
                }
                const bytes = new Uint8Array(chunks.reduce((size, chunk) => size + chunk.length, 0));
                let offset = 0;
                chunks.forEach(chunk => { bytes.set(chunk, offset); offset += chunk.length; });
                return JSON.parse(new TextDecoder().decode(bytes));
            });
    }
    const rows = await staticCatalogPromise;
    const terms = (params.get('q') || '').toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
    const includeDiscontinued = params.get('include_discontinued') === '1';
    const matches = rows.filter(row => {
        if (!includeDiscontinued && row[6]) return false;
        const searchable = `${row[1]} ${row[2]} ${row[5]}`.toLocaleLowerCase();
        return terms.every(term => searchable.includes(term));
    });
    const offset = Number(params.get('offset') || 0);
    const limit = Number(params.get('limit') || 12);
    return {
        total: matches.length,
        results: matches.slice(offset, offset + limit).map(row => ({
            id: row[0], name: row[1], manufacturer: row[2], medicine_type: row[3],
            pack_size: row[4], composition: row[5], is_discontinued: row[6]
        }))
    };
}

function showPage(page) {
    [homepage, recommendationPage].forEach(section => section.classList.add('hidden'));
    document.querySelectorAll('.nav-btn').forEach(button => button.classList.remove('active'));

    const pages = {
        home: [homepage, 'homeNavBtn'],
        symptoms: [recommendationPage, 'symptomNavBtn']
    };
    const selected = pages[page] || pages.home;
    selected[0].classList.remove('hidden');
    document.getElementById(selected[1])?.classList.add('active');
}

document.querySelector('.nav-links')?.addEventListener('click', event => {
    const button = event.target.closest('.nav-btn');
    if (!button) return;
    if (button.id === 'homeNavBtn') showPage('home');
    if (button.id === 'symptomNavBtn') showPage('symptoms');
    document.querySelector('.nav-links').classList.remove('active');
});

document.getElementById('hamburgerMenu')?.addEventListener('click', () => {
    document.querySelector('.nav-links')?.classList.toggle('active');
});
document.getElementById('homeNavBtn')?.addEventListener('click', () => showPage('home'));
document.getElementById('symptomNavBtn')?.addEventListener('click', () => showPage('symptoms'));
showPage('home');
loadIndianMedicineDataset();

async function loadIndianMedicineDataset() {
    try {
        const response = await fetch('static/data/indian_medicines.json');
        if (!response.ok) throw new Error('Medicine dataset could not be loaded');
        const data = await response.json();
        indianMedicines = Array.isArray(data.medicines) ? data.medicines : [];
        medicineDatasetReady = true;
    } catch (error) {
        medicineDatasetReady = false;
    }
}

function addMedicineCard(medicine) {
    const card = document.createElement('article');
    card.className = 'medicine-reference-card';
    const heading = document.createElement('h4');
    heading.textContent = medicine.name;
    const composition = document.createElement('p');
    composition.className = 'medicine-category';
    composition.textContent = medicine.composition || 'Composition not listed';
    const manufacturer = document.createElement('p');
    manufacturer.textContent = `Manufacturer: ${medicine.manufacturer || 'Not listed'}`;
    const pack = document.createElement('p');
    pack.textContent = `Pack: ${medicine.pack_size || 'Not listed'}${medicine.medicine_type ? ` · ${medicine.medicine_type}` : ''}`;
    card.append(heading, composition, manufacturer, pack);
    if (medicine.is_discontinued) {
        const discontinued = document.createElement('p');
        discontinued.className = 'medicine-caution';
        discontinued.textContent = 'Marked as discontinued in the source dataset.';
        card.append(discontinued);
    }
    medicineCards.append(card);
}

async function searchMedicineCatalog(append = false) {
    const query = medicineSearch.value.trim();
    if (query.length < 2) {
        catalogRequest += 1;
        catalogOffset = 0;
        catalogTotal = 0;
        medicineCards.replaceChildren();
        medicineSearchStatus.textContent = 'Enter at least 2 characters to search the catalogue.';
        loadMoreMedicines.classList.add('hidden');
        return;
    }
    if (!append) {
        catalogOffset = 0;
        medicineCards.replaceChildren();
    }
    const requestId = ++catalogRequest;
    medicineSearchStatus.textContent = 'Searching catalogue…';
    loadMoreMedicines.classList.add('hidden');
    const params = new URLSearchParams({
        q: query,
        limit: '12',
        offset: String(catalogOffset),
        include_discontinued: includeDiscontinued.checked ? '1' : '0'
    });
    try {
        const data = await searchCatalog(params);
        if (requestId !== catalogRequest) return;
        catalogTotal = data.total;
        data.results.forEach(addMedicineCard);
        catalogOffset += data.results.length;
        medicineSearchStatus.textContent = data.total
            ? `Showing ${catalogOffset} of ${catalogTotal.toLocaleString()} matches.`
            : 'No catalogue entries matched that search.';
        loadMoreMedicines.classList.toggle('hidden', catalogOffset >= catalogTotal);
    } catch (error) {
        if (requestId !== catalogRequest) return;
        medicineSearchStatus.textContent = error.message || 'The catalogue search failed.';
    }
}

medicineSearch.addEventListener('input', () => {
    clearTimeout(catalogTimer);
    catalogTimer = setTimeout(() => searchMedicineCatalog(), 300);
});
includeDiscontinued.addEventListener('change', () => searchMedicineCatalog());
loadMoreMedicines.addEventListener('click', () => searchMedicineCatalog(true));

const medicineGuideForm = document.getElementById('medicineGuideForm');
const medicineGuideAnswer = document.getElementById('medicineGuideAnswer');
medicineGuideForm.querySelector('button').addEventListener('click', async () => {
    const medicineName = document.getElementById('guideMedicine').value.trim();
    const age = document.getElementById('guideAge').value.trim();
    const submitButton = medicineGuideForm.querySelector('button');
    if (!medicineName || !age) {
        medicineGuideAnswer.textContent = 'Enter the medicine name and the person’s age to look up catalogue information.';
        return;
    }
    submitButton.disabled = true;
    medicineGuideAnswer.replaceChildren();
    medicineGuideAnswer.textContent = 'Looking up the catalogue…';

    try {
        const params = new URLSearchParams({ q: medicineName, limit: '5' });
        const data = await searchCatalog(params);
        medicineGuideAnswer.replaceChildren();

        const intro = document.createElement('p');
        intro.textContent = `You entered ${medicineName}; age provided: ${age}.`;
        medicineGuideAnswer.append(intro);
        if (!data.results.length) {
            const noMatch = document.createElement('p');
            noMatch.textContent = 'No catalogue match was found. Check the spelling and compare the exact name on the medicine package with a pharmacist.';
            medicineGuideAnswer.append(noMatch);
        } else {
            const matchIntro = document.createElement('p');
            matchIntro.textContent = data.results.length > 1
                ? 'Possible catalogue matches are shown below. Brand names can have different ingredients, strengths, and forms, so confirm the exact package.'
                : 'Catalogue information for the matching product:';
            medicineGuideAnswer.append(matchIntro);
            data.results.slice(0, 3).forEach(medicine => {
                const card = document.createElement('article');
                card.className = 'medicine-guide-match';
                const title = document.createElement('h4');
                title.textContent = medicine.name;
                const ingredients = document.createElement('p');
                ingredients.textContent = `Listed composition: ${medicine.composition || 'Not available in this catalogue'}`;
                const product = document.createElement('p');
                product.textContent = `Manufacturer: ${medicine.manufacturer || 'Not listed'} · Form: ${medicine.medicine_type || 'Not listed'} · Pack: ${medicine.pack_size || 'Not listed'}`;
                card.append(title, ingredients, product);
                medicineGuideAnswer.append(card);
            });
        }

        const safety = document.createElement('p');
        safety.className = 'medicine-caution';
        safety.textContent = 'Dose and directions: this catalogue does not include verified dosing, age limits, or product instructions, so Med Bot cannot safely tell you how much to take. Follow the exact package leaflet or prescription and ask a pharmacist or doctor to confirm the dose for this person and product. For a child, do not estimate an adult dose from age; children may need weight- and formulation-specific directions.';
        medicineGuideAnswer.append(safety);
    } catch (error) {
        medicineGuideAnswer.textContent = error.message || 'Could not look up the medicine. Please try again.';
    } finally {
        submitButton.disabled = false;
    }
});

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[character]));
}

function getSymptomLabel(checkbox) {
    return checkbox.closest('label').innerText.trim().replace(/\s+/g, ' ');
}

symptomSearch.addEventListener('input', () => {
    const query = symptomSearch.value.trim().toLocaleLowerCase();
    let matches = 0;
    document.querySelectorAll('.symptoms-section').forEach(section => {
        const checkboxes = section.querySelectorAll('input[type="checkbox"]');
        let sectionMatches = 0;
        checkboxes.forEach(checkbox => {
            const label = checkbox.closest('label');
            const matched = getSymptomLabel(checkbox).toLocaleLowerCase().includes(query);
            label.hidden = !matched;
            if (matched) sectionMatches += 1;
        });
        section.hidden = sectionMatches === 0;
        matches += sectionMatches;
    });
    symptomSearchEmpty.classList.toggle('hidden', matches > 0);
});

document.getElementById('clearSymptomsBtn').addEventListener('click', () => {
    symptomForm.querySelectorAll('input[type="checkbox"]').forEach(checkbox => { checkbox.checked = false; });
    result.classList.add('hidden');
    recommendationDiv.replaceChildren();
});

symptomForm.addEventListener('submit', event => {
    event.preventDefault();
    const selected = Array.from(symptomForm.querySelectorAll('input[type="checkbox"]:checked'));
    if (!selected.length) {
        showToast('Select at least one symptom to create a visit summary.', 'info');
        return;
    }

    const patient = {
        name: document.getElementById('patientName').value.trim(),
        age: document.getElementById('age').value,
        sex: document.getElementById('sex').value,
        bloodPressure: document.getElementById('bp').value,
        temperature: document.getElementById('temperature').value,
        duration: document.getElementById('symptomDuration').value.trim(),
        severity: document.getElementById('symptomSeverity').value
    };
    const symptoms = selected.map(checkbox => ({ key: checkbox.name, label: getSymptomLabel(checkbox) }));
    const selectedKeys = symptoms.map(symptom => symptom.key);
    const matchedMedicines = (medicineDatasetReady ? indianMedicines : []).filter(medicine =>
        medicine.symptomTags.some(tag => selectedKeys.includes(tag))
    );
    const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date());

    recommendationDiv.innerHTML = `
        <article class="recommendation-container">
            <div class="visit-summary-header">
                <div><p class="eyebrow">VISIT PREPARATION</p><h2>Symptom Summary</h2><p>Created ${escapeHtml(date)}</p></div>
                <span class="summary-badge">For your care team</span>
            </div>
            <section class="patient-summary"><h3>Details to share</h3>
                <p><strong>Patient name:</strong> ${escapeHtml(patient.name)}</p>
                ${patient.age ? `<p><strong>Age:</strong> ${escapeHtml(patient.age)}</p>` : ''}
                ${patient.sex ? `<p><strong>Sex:</strong> ${escapeHtml(patient.sex)}</p>` : ''}
                ${patient.bloodPressure ? `<p><strong>Blood pressure:</strong> ${escapeHtml(patient.bloodPressure)}</p>` : ''}
                ${patient.temperature ? `<p><strong>Temperature:</strong> ${escapeHtml(patient.temperature)} °C</p>` : ''}
                ${patient.duration ? `<p><strong>Duration:</strong> ${escapeHtml(patient.duration)}</p>` : ''}
                ${patient.severity ? `<p><strong>Self-reported severity:</strong> ${escapeHtml(patient.severity)}</p>` : ''}
            </section>
            <section class="patient-summary"><h3>Selected symptoms (${symptoms.length})</h3>
                <ul class="summary-symptoms">${symptoms.map(symptom => `<li>${escapeHtml(symptom.label)}</li>`).join('')}</ul>
            </section>
            <section class="patient-summary"><h3>Indian generic medicine references</h3>
                ${matchedMedicines.length ? `<p>These limited general references have symptom tags matching your selection. They do not identify the cause or recommend treatment.</p><div class="matched-medicines">${matchedMedicines.map(medicine => `<article class="matched-medicine"><h4>${escapeHtml(medicine.genericName)}</h4><p><strong>${escapeHtml(medicine.category)}</strong></p><p>${escapeHtml(medicine.referenceUse)}</p><p class="medicine-caution">${escapeHtml(medicine.caution)}</p><a href="${escapeHtml(medicine.sourceUrl)}" target="_blank" rel="noopener noreferrer">Source: ${escapeHtml(medicine.source)}</a></article>`).join('')}</div>` : '<p>No generic reference entries matched these symptoms. Discuss symptoms with a healthcare professional.</p>'}
            </section>
            <div class="disclaimer"><p><strong>For discussion only.</strong> This tool does not diagnose conditions or choose treatment. Never start, stop, or change a medicine based only on this summary. Check with a doctor or pharmacist, especially for children, pregnancy, allergies, chronic conditions, or other medicines.</p></div>
        </article>`;
    result.classList.remove('hidden');
    result.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

document.getElementById('printSummaryBtn').addEventListener('click', () => {
    if (result.classList.contains('hidden')) {
        showToast('Create a symptom summary first.', 'info');
        return;
    }
    window.print();
});

function showToast(message, type = 'info', duration = 3500) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), duration);
}

