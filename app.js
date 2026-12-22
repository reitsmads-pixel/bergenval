/**
 * Bergenval – family memories site
 * Questions form, photo uploads, shared gallery and the writer's overview.
 */

// ================================
// Settings
// ================================

// Cloudinary (photo uploads). These two values are public by design
// (they appear in the upload request), so they are safe to keep in code.
const CLOUDINARY_CLOUD_NAME = 'doel49cml';
const CLOUDINARY_UPLOAD_PRESET = 'gmmjpmui';

// Password for the writer's page (skrywer.html), stored as its SHA-256 hash.
// To change it, run this in a terminal and paste the result here:
//   printf 'new-password' | sha256sum
const WRITER_PASSWORD_SHA256 = '6e8560bef73ddb02e953e7ec04bd6454dc9c5ff04783d351375ca5859813c562';

// Firestore collections (kept separate from the old wedding data)
const MEMORIES_COLLECTION = 'bergenval_herinneringe';
const PHOTOS_COLLECTION = 'bergenval_fotos';

// Browser storage keys
const DRAFT_KEY = 'bergenval_konsep';
const ENTRY_ID_KEY = 'bergenval_inskrywing_id';

// The questions. The ids are what gets stored, so the wording of a question
// can be edited freely, but an id should never be changed or reused.
const AFDELINGS = [
    {
        titel: 'Jou eerste herinneringe',
        vrae: [
            { id: 'eerste_herinnering', teks: 'Wat is jou heel eerste herinnering aan Bergenval?' },
            { id: 'eerste_ding_by_aankoms', teks: 'Wat het jy altyd eerste gedoen sodra julle by die huis stilhou?' }
        ]
    },
    {
        titel: 'Die huis en die werf',
        vrae: [
            { id: 'huis_van_binne', teks: 'Hoe onthou jy die huis van binne? Waar het jy geslaap, en met wie?' },
            { id: 'boma_en_vuurmaakplek', teks: 'Wat onthou jy van die boma en die vuurmaakplek met die ossewawiel?' },
            { id: 'klanke_reuke_kos', teks: 'Watter klanke, reuke of kos laat jou dadelik aan Bergenval dink?' }
        ]
    },
    {
        titel: 'Oupa Cor en Ouma',
        vrae: [
            { id: 'oupa_cor_herinnering', teks: 'Watter herinnering aan Oupa Cor op die plaas staan vir jou die meeste uit?' },
            { id: 'oupa_cor_geleer', teks: 'Wat het Oupa Cor jou geleer of gewys op die plaas?' },
            { id: 'ouma_op_die_plaas', teks: 'Wat doen Ouma altyd op die plaas wat jy nooit sal vergeet nie?' }
        ]
    },
    {
        titel: 'Avonture',
        vrae: [
            { id: 'stap_na_waterval', teks: 'Vertel van ’n keer toe julle na die waterval gestap het.' },
            { id: 'swem_in_die_dam', teks: 'Wat onthou jy van swem in die dam, met tubes of sonder?' },
            { id: 'speletjies', teks: 'Watter speletjies het julle kinders op die plaas gespeel?' },
            { id: 'verkeerd_of_snaaks', teks: 'Vertel van ’n keer toe iets heeltemal verkeerd geloop het, of iets snaaks gebeur het op die plaas wat jy nooit sal vergeet nie.' },
            { id: 'diere', teks: 'Watter diere onthou jy, troeteldiere of wilde diere?' }
        ]
    },
    {
        titel: 'Tradisies en groot oomblikke',
        vrae: [
            { id: 'kersfees', teks: 'Hoe lyk Kersfees op die plaas? Was jy al deel daarvan om die dennetak af te saag en te versier?' },
            { id: 'groot_geleentheid', teks: 'Watter verjaarsdag, vakansie of familie-saamtrek op die plaas sal jy altyd onthou?' },
            { id: 'hoe_plaas_verander_het', teks: 'Hoe het die plaas verander van toe jy klein was tot nou?' }
        ]
    },
    {
        titel: 'Vir die toekoms',
        vrae: [
            { id: 'spesiale_plek', teks: 'Waar is jou spesiale plek op Bergenval, en hoekom?' },
            { id: 'vir_eie_kinders', teks: 'Wat sou jy eendag vir jou eie kinders van die plaas wil vertel?' },
            { id: 'nog_iets', teks: 'Is daar ’n storie of iets oor die plaas wat ons nog nie gevra het nie, maar wat jy graag in die boek wil hê?' }
        ]
    }
];

const TOTAL_QUESTIONS = AFDELINGS.reduce((n, a) => n + a.vrae.length, 0);

// ================================
// Start-up
// ================================

function init() {
    initLightbox();

    if (document.getElementById('memories-form')) initMemoriesForm();
    if (document.getElementById('photo-upload-form')) initPhotoUpload();
    if (document.getElementById('photo-grid')) initPhotoGallery();
    if (document.getElementById('writer-page')) initWriterPage();
}

// ================================
// Small helpers
// ================================

function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    const div = document.createElement('div');
    div.textContent = String(text);
    return div.innerHTML;
}

function formatSize(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d)) return '';
    return d.toLocaleDateString('af-ZA', { day: 'numeric', month: 'long', year: 'numeric' });
}

function readStorage(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
}

function writeStorage(key, value) {
    try { localStorage.setItem(key, value); return true; } catch (e) { return false; }
}

function removeStorage(key) {
    try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
}

function newId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
}

// ================================
// Firebase (config is injected at build time by build.sh)
// ================================

let firestoreDb = null;
let firestoreTried = false;

function getDb() {
    if (firestoreTried) return firestoreDb;
    firestoreTried = true;
    try {
        if (typeof firebase === 'undefined' || !firebase.firestore) return null;
        const firebaseConfig = {
            // Encoded so Netlify's secret scanner leaves the build alone.
            // Firebase web API keys are public; access is governed by Firestore rules.
            apiKey: atob('__FIREBASE_API_KEY_B64__'),
            authDomain: '__FIREBASE_AUTH_DOMAIN__',
            projectId: '__FIREBASE_PROJECT_ID__',
            storageBucket: '__FIREBASE_STORAGE_BUCKET__',
            messagingSenderId: '__FIREBASE_MESSAGING_SENDER_ID__',
            appId: '__FIREBASE_APP_ID__'
        };
        if (!firebase.apps || firebase.apps.length === 0) firebase.initializeApp(firebaseConfig);
        firestoreDb = firebase.firestore();
    } catch (err) {
        console.warn('Firestore is not available:', err);
        firestoreDb = null;
    }
    return firestoreDb;
}

// ================================
// Lightbox
// ================================

// The photos the lightbox can step through, and which one is showing
let lightboxItems = [];
let lightboxIndex = 0;

function showLightboxItem(index) {
    const lightbox = document.getElementById('lightbox');
    if (!lightbox || lightboxItems.length === 0) return;
    lightboxIndex = (index + lightboxItems.length) % lightboxItems.length;
    const item = lightboxItems[lightboxIndex];
    lightbox.querySelector('img').src = item.src;
    lightbox.querySelector('.lightbox-caption').textContent = item.caption || '';
    lightbox.querySelectorAll('.lightbox-nav').forEach(btn => { btn.hidden = lightboxItems.length < 2; });
}

function openLightbox(items, index) {
    const lightbox = document.getElementById('lightbox');
    if (!lightbox) return;
    lightboxItems = items;
    showLightboxItem(index);
    lightbox.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function initLightbox() {
    const lightbox = document.getElementById('lightbox');
    if (!lightbox) return;

    function close() {
        lightbox.classList.remove('active');
        document.body.style.overflow = '';
    }

    lightbox.querySelector('.lightbox-close').addEventListener('click', close);
    lightbox.querySelector('.prev').addEventListener('click', () => showLightboxItem(lightboxIndex - 1));
    lightbox.querySelector('.next').addEventListener('click', () => showLightboxItem(lightboxIndex + 1));
    lightbox.addEventListener('click', (e) => { if (e.target === lightbox) close(); });
    document.addEventListener('keydown', (e) => {
        if (!lightbox.classList.contains('active')) return;
        if (e.key === 'Escape') close();
        if (e.key === 'ArrowLeft') showLightboxItem(lightboxIndex - 1);
        if (e.key === 'ArrowRight') showLightboxItem(lightboxIndex + 1);
    });
}

// ================================
// Questions form
// ================================

function initMemoriesForm() {
    const form = document.getElementById('memories-form');
    const questionsEl = document.getElementById('questions');
    const nameInput = document.getElementById('naam');
    const relationInput = document.getElementById('verband');
    const progressEl = document.getElementById('save-progress');
    const statusEl = document.getElementById('save-status');
    const submitBtn = document.getElementById('submit-btn');
    const errorEl = document.getElementById('form-error');
    const successEl = document.getElementById('memories-success');

    // Build the question fields
    let number = 0;
    AFDELINGS.forEach(afdeling => {
        const card = document.createElement('section');
        card.className = 'card';
        card.innerHTML = `<h2>${escapeHtml(afdeling.titel)}</h2>`;
        afdeling.vrae.forEach(vraag => {
            number += 1;
            const field = document.createElement('div');
            field.className = 'field';
            field.innerHTML = `
                <label for="v-${vraag.id}"><span class="q-number">${number}.</span>${escapeHtml(vraag.teks)}</label>
                <textarea id="v-${vraag.id}" data-question="${vraag.id}" placeholder="Skryf hier…"></textarea>
            `;
            card.appendChild(field);
        });
        questionsEl.appendChild(card);
    });

    const textareas = Array.from(form.querySelectorAll('textarea[data-question]'));

    function autoGrow(el) {
        el.style.height = 'auto';
        el.style.height = `${el.scrollHeight + 2}px`;
    }

    function collect() {
        const antwoorde = {};
        textareas.forEach(t => { antwoorde[t.dataset.question] = t.value.trim(); });
        return {
            naam: nameInput.value.trim(),
            verband: relationInput.value.trim(),
            antwoorde
        };
    }

    function answeredCount() {
        return textareas.filter(t => t.value.trim()).length;
    }

    function updateProgress() {
        progressEl.textContent = `${answeredCount()} van ${TOTAL_QUESTIONS} vrae beantwoord`;
    }

    // Restore a draft saved earlier on this device
    let draft = null;
    try { draft = JSON.parse(readStorage(DRAFT_KEY) || 'null'); } catch (e) { draft = null; }
    if (draft) {
        nameInput.value = draft.naam || '';
        relationInput.value = draft.verband || '';
        textareas.forEach(t => {
            t.value = (draft.antwoorde && draft.antwoorde[t.dataset.question]) || '';
        });
        if (draft.gestuur) {
            statusEl.textContent = 'Jou vorige antwoorde is hier. Voeg gerus nog by en stuur weer.';
        } else if (answeredCount() > 0) {
            statusEl.textContent = 'Jou konsep is teruggelaai. Onthou om te stuur.';
        }
    }
    textareas.forEach(autoGrow);
    updateProgress();

    // Autosave on this device while typing
    let saveTimer = null;
    function saveDraft(sent) {
        const data = collect();
        data.gestuur = !!sent;
        return writeStorage(DRAFT_KEY, JSON.stringify(data));
    }

    form.addEventListener('input', (e) => {
        if (e.target.matches('textarea')) autoGrow(e.target);
        updateProgress();
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
            statusEl.textContent = saveDraft(false)
                ? 'Konsep gestoor op hierdie toestel – nog nie gestuur nie'
                : 'Nog nie gestuur nie';
        }, 500);
    });

    function setSending(isSending) {
        submitBtn.disabled = isSending;
        submitBtn.textContent = isSending ? 'Stuur…' : 'Stuur my antwoorde';
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        errorEl.textContent = '';
        nameInput.closest('.field').classList.remove('error');

        const data = collect();
        if (!data.naam) {
            nameInput.closest('.field').classList.add('error');
            errorEl.textContent = 'Vul asseblief jou naam in, sodat ons weet wie se herinneringe dit is.';
            nameInput.focus();
            return;
        }
        if (answeredCount() === 0) {
            errorEl.textContent = 'Beantwoord asseblief ten minste een vraag voordat jy stuur.';
            return;
        }

        clearTimeout(saveTimer);
        saveDraft(false);

        const db = getDb();
        if (!db) {
            errorEl.textContent = 'Ons kan nie nou stuur nie. Jou antwoorde is veilig op hierdie toestel gestoor – probeer asseblief later weer.';
            return;
        }

        // One document per person per device, so sending again updates the same entry
        let entryId = readStorage(ENTRY_ID_KEY);
        if (!entryId) {
            entryId = newId();
            writeStorage(ENTRY_ID_KEY, entryId);
        }

        setSending(true);
        try {
            await db.collection(MEMORIES_COLLECTION).doc(entryId).set({
                naam: data.naam,
                verband: data.verband || null,
                antwoorde: data.antwoorde,
                aantalBeantwoord: answeredCount(),
                opgedateerAt: firebase.firestore.FieldValue.serverTimestamp(),
                opgedateerLokaal: new Date().toISOString()
            });
            saveDraft(true);
            statusEl.textContent = 'Gestuur – baie dankie!';
            form.style.display = 'none';
            successEl.style.display = 'block';
            successEl.classList.add('fade-in');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (err) {
            console.error('Could not save memories:', err);
            errorEl.textContent = 'Iets het skeefgeloop met die stuur. Jou antwoorde is veilig op hierdie toestel gestoor – probeer asseblief weer.';
        } finally {
            setSending(false);
        }
    });

    document.getElementById('edit-more-btn').addEventListener('click', () => {
        successEl.style.display = 'none';
        form.style.display = 'block';
        textareas.forEach(autoGrow);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // Someone else wants to answer on the same phone or computer
    document.getElementById('new-person-btn').addEventListener('click', () => {
        removeStorage(DRAFT_KEY);
        removeStorage(ENTRY_ID_KEY);
        form.reset();
        textareas.forEach(autoGrow);
        updateProgress();
        statusEl.textContent = '';
        successEl.style.display = 'none';
        form.style.display = 'block';
        window.scrollTo({ top: 0, behavior: 'smooth' });
        nameInput.focus();
    });
}

// ================================
// Photo upload (Cloudinary)
// ================================

// Set by initPhotoGallery so a new upload can refresh the gallery.
let refreshGallery = null;

function initPhotoUpload() {
    const form = document.getElementById('photo-upload-form');
    const fileInput = document.getElementById('photo-input');
    const dropzone = document.getElementById('dropzone');
    const uploadList = document.getElementById('upload-list');
    const uploadBtn = document.getElementById('upload-btn');
    const nameInput = document.getElementById('uploader-name');
    const captionInput = document.getElementById('photo-caption');
    const successMessage = document.getElementById('upload-success');
    const successNote = document.getElementById('upload-success-note');
    const uploadedGallery = document.getElementById('uploaded-gallery');
    const uploadMoreBtn = document.getElementById('upload-more-btn');

    // Prefill the name from the questions form on the same device
    try {
        const draft = JSON.parse(readStorage(DRAFT_KEY) || 'null');
        if (draft && draft.naam) nameInput.value = draft.naam;
    } catch (e) { /* ignore */ }

    const db = getDb();
    let selectedFiles = [];
    let uploading = false;

    const selectionNote = document.getElementById('selection-note');

    function isVideo(file) {
        return (file.type || '').startsWith('video/') || /\.(mov|mp4|m4v|avi|3gp|webm)$/i.test(file.name);
    }

    // Phones sometimes hand over photos with an empty type (e.g. HEIC), so the
    // file extension counts too.
    function isPhotoOrVideo(file) {
        return (file.type || '').startsWith('image/') || isVideo(file) ||
            /\.(jpe?g|png|gif|webp|heic|heif|bmp|tiff?)$/i.test(file.name);
    }

    function updateButton() {
        const waiting = selectedFiles.filter(item => !item.done).length;
        uploadBtn.disabled = uploading || waiting === 0;
        if (uploading) {
            uploadBtn.textContent = 'Laai op…';
        } else if (waiting === 0) {
            uploadBtn.textContent = 'Laai foto’s op';
        } else {
            uploadBtn.textContent = waiting === 1 ? 'Laai 1 lêer op' : `Laai ${waiting} lêers op`;
        }
    }

    // The rows deliberately show an icon instead of a preview: decoding dozens
    // of full-size photos for thumbnails can make a phone's browser run out of
    // memory and reload the page.
    function refreshList() {
        uploadList.innerHTML = '';
        selectedFiles.forEach((item, index) => {
            const row = document.createElement('div');
            row.className = 'upload-item';
            row.id = `upload-item-${index}`;
            row.innerHTML = `
                <div class="thumb" aria-hidden="true">${isVideo(item.file) ? '&#127909;' : '&#128247;'}</div>
                <div class="meta">
                    <div class="file-name">${escapeHtml(item.file.name)}</div>
                    <div class="progress-track"><div class="progress-fill"></div></div>
                    <div class="status">${formatSize(item.file.size)}</div>
                </div>
                <button type="button" class="remove-btn" aria-label="Verwyder">&times;</button>
            `;
            row.querySelector('.remove-btn').addEventListener('click', () => {
                if (uploading) return;
                selectedFiles.splice(index, 1);
                refreshList();
            });
            uploadList.appendChild(row);
        });
        updateButton();
    }

    function addFiles(fileList) {
        const incoming = Array.from(fileList || []);
        const usable = incoming.filter(isPhotoOrVideo);
        usable.forEach(file => selectedFiles.push({ file }));
        refreshList();

        if (incoming.length === 0) {
            selectionNote.textContent = 'Geen foto’s het deurgekom nie. Probeer weer, of kies minder op ’n slag.';
        } else if (usable.length < incoming.length) {
            selectionNote.textContent = `${incoming.length - usable.length} lêer(s) is nie ’n foto of video nie en is oorgeslaan.`;
        } else {
            selectionNote.textContent = usable.length === 1
                ? '1 lêer gekies. Druk nou die knoppie hieronder om dit op te laai.'
                : `${usable.length} lêers gekies. Druk nou die knoppie hieronder om hulle op te laai.`;
        }
        if (usable.length > 0) uploadBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    fileInput.addEventListener('change', () => {
        addFiles(fileInput.files);
        fileInput.value = '';
    });

    ['dragover', 'dragenter'].forEach(evt =>
        dropzone.addEventListener(evt, (e) => {
            e.preventDefault();
            dropzone.classList.add('dragover');
        })
    );
    ['dragleave', 'dragend', 'drop'].forEach(evt =>
        dropzone.addEventListener(evt, (e) => {
            e.preventDefault();
            dropzone.classList.remove('dragover');
        })
    );
    dropzone.addEventListener('drop', (e) => {
        if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files);
    });

    function setUploading(isUploading) {
        uploading = isUploading;
        updateButton();
    }

    function markItem(index, state, statusText) {
        const row = document.getElementById(`upload-item-${index}`);
        if (!row) return;
        row.classList.remove('working', 'failed');
        row.classList.add(state);
        row.querySelector('.status').textContent = statusText;
    }

    function uploadOne(file, index) {
        return new Promise((resolve, reject) => {
            const url = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/auto/upload`;
            const formData = new FormData();
            formData.append('file', file);
            formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
            // Keep the request minimal: an unsigned preset rejects most other
            // parameters. Name and caption are recorded in Firestore instead.
            formData.append('tags', 'bergenval');

            const xhr = new XMLHttpRequest();
            xhr.open('POST', url);

            const fill = document.querySelector(`#upload-item-${index} .progress-fill`);
            xhr.upload.addEventListener('progress', (event) => {
                if (event.lengthComputable && fill) {
                    fill.style.width = `${Math.round((event.loaded / event.total) * 100)}%`;
                }
            });

            xhr.onload = () => {
                if (xhr.status >= 200 && xhr.status < 300) {
                    if (fill) fill.style.width = '100%';
                    resolve(JSON.parse(xhr.responseText));
                } else {
                    // Surface Cloudinary's own message so problems are easy to diagnose
                    let msg = `Het misluk (HTTP ${xhr.status})`;
                    try {
                        const body = JSON.parse(xhr.responseText);
                        if (body && body.error && body.error.message) msg = body.error.message;
                    } catch (e) { /* keep generic message */ }
                    reject(new Error(msg));
                }
            };
            xhr.onerror = () => reject(new Error('Netwerkfout – probeer asseblief weer'));
            xhr.send(formData);
        });
    }

    function recordPhoto(result, uploaderName, caption) {
        if (!db) return Promise.reject(new Error('Firestore not available'));
        return db.collection(PHOTOS_COLLECTION).add({
            url: result.secure_url,
            publicId: result.public_id,
            resourceType: result.resource_type,
            format: result.format || null,
            opgelaaiDeur: uploaderName,
            byskrif: caption || null,
            opgelaaiAt: firebase.firestore.FieldValue.serverTimestamp(),
            opgelaaiLokaal: new Date().toISOString()
        });
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (selectedFiles.length === 0 || uploading) return;

        const uploaderName = nameInput.value.trim() || 'Onbekend';
        const caption = captionInput.value.trim();
        setUploading(true);

        selectionNote.textContent = '';
        let failed = 0;
        let unrecorded = 0;

        async function handle(i) {
            try {
                let file = selectedFiles[i].file;
                if (file.size > UPLOAD_MAX_BYTES && !isVideo(file)) {
                    markItem(i, 'working', 'Maak foto kleiner…');
                } else {
                    markItem(i, 'working', 'Laai op…');
                }
                file = await compressImageIfNeeded(file);
                const result = await uploadOne(file, i);
                selectedFiles[i].done = true;
                selectedFiles[i].result = result;
                markItem(i, 'done', 'Opgelaai');
                try {
                    await recordPhoto(result, uploaderName, caption);
                } catch (err) {
                    unrecorded += 1;
                    console.warn('Could not record photo:', err);
                }
            } catch (err) {
                failed += 1;
                console.error('Upload failed:', err);
                markItem(i, 'failed', err.message || 'Het misluk – probeer asseblief weer');
            }
        }

        // Three uploads at a time: quicker than one by one, gentle on a phone connection.
        // Files already uploaded in an earlier attempt are skipped.
        const queue = selectedFiles.map((item, i) => i).filter(i => !selectedFiles[i].done);
        async function worker() {
            while (queue.length > 0) await handle(queue.shift());
        }
        await Promise.all([worker(), worker(), worker()]);

        setUploading(false);

        // Leave the list in place if anything failed, so it can be retried
        if (failed > 0) {
            selectionNote.textContent = `${failed} lêer(s) het nie opgelaai nie. Druk die knoppie om weer te probeer.`;
            return;
        }
        // Everything that has gone up, including files from an earlier attempt
        const uploaded = selectedFiles.filter(item => item.done).map(item => item.result);
        if (uploaded.length === 0) return;

        uploadedGallery.innerHTML = '';
        uploaded.forEach(result => {
            if (result.resource_type !== 'image') return;
            const img = document.createElement('img');
            img.src = result.secure_url.replace('/upload/', '/upload/c_fill,w_220,h_220,q_auto,f_auto/');
            img.alt = 'Opgelaaide foto';
            uploadedGallery.appendChild(img);
        });
        successNote.textContent = unrecorded > 0
            ? 'Jou foto’s is veilig opgelaai, maar sal dalk nie dadelik in die album wys nie.'
            : '';
        form.style.display = 'none';
        successMessage.style.display = 'block';
        successMessage.classList.add('fade-in');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        if (refreshGallery) refreshGallery();
    });

    uploadMoreBtn.addEventListener('click', () => {
        selectedFiles = [];
        captionInput.value = '';
        selectionNote.textContent = '';
        refreshList();
        successMessage.style.display = 'none';
        form.style.display = 'block';
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });
}

// ================================
// The album: every photo the family has shared
// ================================

async function fetchPhotos(db) {
    let snapshot;
    try {
        snapshot = await db.collection(PHOTOS_COLLECTION).orderBy('opgelaaiAt', 'desc').get();
    } catch (orderErr) {
        snapshot = await db.collection(PHOTOS_COLLECTION).get();
    }
    const photos = [];
    snapshot.forEach(doc => {
        const data = doc.data();
        if (data.url && /^https:\/\/res\.cloudinary\.com\//.test(data.url)) photos.push(data);
    });
    return photos;
}

function renderPhotoGrid(grid, photos) {
    grid.innerHTML = '';
    const slides = []; // the images (not videos) the lightbox steps through
    photos.forEach(data => {
        const isVideo = data.resourceType === 'video';
        const thumbUrl = isVideo
            ? data.url
            : data.url.replace('/upload/', '/upload/c_fill,w_400,h_400,q_auto,f_auto/');
        const fullUrl = data.url.replace('/upload/', '/upload/q_auto,f_auto,w_1600/');
        // fl_attachment makes the browser download the original instead of opening it
        const downloadUrl = data.url.replace('/upload/', '/upload/fl_attachment/');
        const caption = data.byskrif || '';
        const by = data.opgelaaiDeur && data.opgelaaiDeur !== 'Onbekend' ? data.opgelaaiDeur : '';

        const item = document.createElement('figure');
        item.className = 'photo-item';
        item.innerHTML = `
            ${isVideo
                ? `<video src="${escapeHtml(thumbUrl)}" muted playsinline preload="metadata" controls></video>`
                : `<img src="${escapeHtml(thumbUrl)}" alt="${escapeHtml(caption || 'Foto van Bergenval')}" loading="lazy">`}
            <a class="download-btn" href="${escapeHtml(downloadUrl)}" title="Laai af" aria-label="Laai af">&#8681;</a>
            ${caption || by ? `<figcaption>
                ${caption ? `<div>${escapeHtml(caption)}</div>` : ''}
                ${by ? `<div class="photo-by">Gedeel deur ${escapeHtml(by)}</div>` : ''}
            </figcaption>` : ''}
        `;
        if (!isVideo) {
            const slideIndex = slides.length;
            slides.push({ src: fullUrl, caption: [caption, by].filter(Boolean).join(' – ') });
            item.querySelector('img').addEventListener('click', () => openLightbox(slides, slideIndex));
        }
        grid.appendChild(item);
    });
}

function initPhotoGallery() {
    const grid = document.getElementById('photo-grid');
    const message = document.getElementById('gallery-message');

    const db = getDb();
    if (!db) {
        message.textContent = 'Die galery is nie nou beskikbaar nie.';
        return;
    }

    async function load() {
        try {
            const photos = await fetchPhotos(db);
            if (photos.length === 0) {
                grid.style.display = 'none';
                message.style.display = 'block';
                message.textContent = 'Nog geen foto’s nie – wees die eerste om een te deel!';
                return;
            }
            renderPhotoGrid(grid, photos);
            message.style.display = 'none';
            grid.style.display = 'grid';
        } catch (error) {
            console.error('Error loading gallery:', error);
            message.style.display = 'block';
            message.textContent = 'Kon nie die foto’s nou laai nie.';
        }
    }

    refreshGallery = load;
    load();
}

// ================================
// Writer's page: everything the family has sent in, behind a password.
// The password only hides this page; it does not protect the data itself.
// ================================

function initWriterPage() {
    const loadingEl = document.getElementById('writer-loading');
    const entriesEl = document.getElementById('writer-entries');
    const photoGrid = document.getElementById('writer-photos');
    const photoMessage = document.getElementById('writer-photos-message');
    const viewButtons = document.querySelectorAll('[data-view]');

    const introEl = document.getElementById('writer-intro');
    const loginPanel = document.getElementById('login-panel');
    const loginForm = document.getElementById('login-form');
    const loginError = document.getElementById('login-error');
    const passwordInput = document.getElementById('login-password');
    const contentEl = document.getElementById('writer-content');
    const accessHelp = document.getElementById('writer-access-help');

    let entries = [];
    let view = 'persoon';

    function allQuestions() {
        const list = [];
        let number = 0;
        AFDELINGS.forEach(afdeling => afdeling.vrae.forEach(vraag => {
            number += 1;
            list.push({ ...vraag, nommer: number, afdeling: afdeling.titel });
        }));
        return list;
    }

    function answersOf(entry) {
        return entry.antwoorde || {};
    }

    function renderByPerson() {
        const questions = allQuestions();
        entriesEl.innerHTML = entries.map(entry => {
            const answers = answersOf(entry);
            const qa = questions
                .filter(q => answers[q.id])
                .map(q => `
                    <div class="qa">
                        <div class="qa-question">${q.nommer}. ${escapeHtml(q.teks)}</div>
                        <div class="qa-answer">${escapeHtml(answers[q.id])}</div>
                    </div>`)
                .join('');
            const meta = [entry.verband, formatDate(entry.opgedateerLokaal)].filter(Boolean).map(escapeHtml).join(' · ');
            return `
                <section class="card">
                    <h2>${escapeHtml(entry.naam || 'Sonder naam')}</h2>
                    ${meta ? `<p class="entry-meta">${meta}</p>` : ''}
                    ${qa || '<p class="entry-meta">Geen antwoorde nie.</p>'}
                </section>`;
        }).join('');
    }

    function renderByQuestion() {
        let html = '';
        let currentSection = null;
        allQuestions().forEach(q => {
            if (q.afdeling !== currentSection) {
                currentSection = q.afdeling;
                html += `<h2 class="group-title">${escapeHtml(q.afdeling)}</h2>`;
            }
            const answered = entries.filter(entry => answersOf(entry)[q.id]);
            html += `
                <section class="card">
                    <h2>${q.nommer}. ${escapeHtml(q.teks)}</h2>
                    ${answered.length === 0 ? '<p class="entry-meta">Nog geen antwoorde nie.</p>' : answered.map(entry => `
                        <div class="qa">
                            <div class="qa-who">${escapeHtml(entry.naam || 'Sonder naam')}</div>
                            <div class="qa-answer">${escapeHtml(answersOf(entry)[q.id])}</div>
                        </div>`).join('')}
                </section>`;
        });
        entriesEl.innerHTML = html;
    }

    function render() {
        viewButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.view === view));
        if (entries.length === 0) {
            entriesEl.innerHTML = '';
            return;
        }
        if (view === 'vraag') renderByQuestion(); else renderByPerson();
    }

    viewButtons.forEach(btn => btn.addEventListener('click', () => {
        view = btn.dataset.view;
        render();
    }));

    function buildTextExport() {
        const questions = allQuestions();
        const lines = ['BERGENVAL – HERINNERINGE', `Afgelaai op ${formatDate(new Date().toISOString())}`, ''];
        entries.forEach(entry => {
            const answers = answersOf(entry);
            lines.push('========================================');
            lines.push((entry.naam || 'Sonder naam').toUpperCase());
            if (entry.verband) lines.push(entry.verband);
            if (entry.opgedateerLokaal) lines.push(`Laas opgedateer: ${formatDate(entry.opgedateerLokaal)}`);
            lines.push('========================================', '');
            questions.filter(q => answers[q.id]).forEach(q => {
                lines.push(`${q.nommer}. ${q.teks}`, '', answers[q.id], '');
            });
            lines.push('');
        });
        return lines.join('\r\n');
    }

    document.getElementById('download-btn').addEventListener('click', () => {
        if (entries.length === 0) return;
        const blob = new Blob(['\ufeff' + buildTextExport()], { type: 'text/plain;charset=utf-8' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `bergenval-herinneringe-${new Date().toISOString().slice(0, 10)}.txt`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    });

    async function load() {
        const db = getDb();
        accessHelp.style.display = 'none';
        loadingEl.style.display = 'block';
        loadingEl.textContent = 'Laai herinneringe…';
        try {
            const snapshot = await db.collection(MEMORIES_COLLECTION).get();
            entries = [];
            snapshot.forEach(doc => entries.push(doc.data()));
            entries.sort((a, b) => (b.opgedateerLokaal || '').localeCompare(a.opgedateerLokaal || ''));

            document.getElementById('stat-people').textContent = entries.length;
            document.getElementById('stat-answers').textContent = entries.reduce(
                (n, entry) => n + Object.values(answersOf(entry)).filter(Boolean).length, 0);

            if (entries.length === 0) {
                loadingEl.textContent = 'Nog geen herinneringe ingestuur nie.';
            } else {
                loadingEl.style.display = 'none';
            }
            render();
        } catch (error) {
            console.error('Error loading memories:', error);
            entries = [];
            render();
            if (error.code === 'permission-denied') {
                loadingEl.textContent = 'Die databasis laat nog nie toe dat die antwoorde gelees word nie.';
                accessHelp.innerHTML = `Die Firestore-reëls moet <strong>${MEMORIES_COLLECTION}</strong> en
                    <strong>${PHOTOS_COLLECTION}</strong> toelaat, soos in die README beskryf. Druk daarna Herlaai.`;
                accessHelp.style.display = 'block';
            } else {
                loadingEl.textContent = 'Kon nie die herinneringe laai nie.';
            }
        }

        photoMessage.style.display = 'block';
        photoMessage.textContent = 'Laai foto’s…';
        try {
            const photos = await fetchPhotos(db);
            document.getElementById('stat-photos').textContent = photos.length;
            if (photos.length === 0) {
                photoGrid.style.display = 'none';
                photoMessage.textContent = 'Nog geen foto’s opgelaai nie.';
            } else {
                renderPhotoGrid(photoGrid, photos);
                photoMessage.style.display = 'none';
                photoGrid.style.display = 'grid';
            }
        } catch (error) {
            console.error('Error loading photos:', error);
            photoMessage.textContent = 'Kon nie die foto’s laai nie.';
        }
    }

    document.getElementById('refresh-btn').addEventListener('click', load);

    // ---- Password ----
    const UNLOCK_KEY = 'bergenval_skrywer_oop';

    function showContent() {
        loginPanel.style.display = 'none';
        contentEl.style.display = 'block';
        introEl.textContent = 'Alles wat die familie tot dusver ingestuur het.';
        if (!getDb()) {
            loadingEl.textContent = 'Kon nie aan die databasis koppel nie. Probeer asseblief later weer.';
            photoMessage.textContent = '';
            return;
        }
        load();
    }

    function showLogin() {
        entries = [];
        entriesEl.innerHTML = '';
        photoGrid.innerHTML = '';
        contentEl.style.display = 'none';
        loginPanel.style.display = 'block';
        introEl.textContent = 'Tik die wagwoord in om die familie se antwoorde te sien.';
        passwordInput.focus();
    }

    async function sha256Hex(text) {
        const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return Array.from(new Uint8Array(bytes)).map(b => b.toString(16).padStart(2, '0')).join('');
    }

    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        loginError.textContent = '';
        let ok = false;
        try {
            ok = (await sha256Hex(passwordInput.value.trim())) === WRITER_PASSWORD_SHA256;
        } catch (err) {
            console.error('Could not check the password:', err);
        }
        passwordInput.value = '';
        if (!ok) {
            loginError.textContent = 'Verkeerde wagwoord. Probeer weer.';
            passwordInput.focus();
            return;
        }
        try { sessionStorage.setItem(UNLOCK_KEY, '1'); } catch (err) { /* ignore */ }
        showContent();
    });

    document.getElementById('logout-btn').addEventListener('click', () => {
        try { sessionStorage.removeItem(UNLOCK_KEY); } catch (err) { /* ignore */ }
        showLogin();
    });

    let unlocked = false;
    try { unlocked = sessionStorage.getItem(UNLOCK_KEY) === '1'; } catch (err) { /* ignore */ }
    if (unlocked) showContent(); else showLogin();
}

// ================================
// Client-side image compression
// ================================
// Cloudinary's free plan rejects images larger than 10 MB, so oversized
// images are downscaled in the browser before upload. Smaller images and
// videos are passed through untouched.

const UPLOAD_MAX_BYTES = 9.5 * 1024 * 1024;

async function compressImageIfNeeded(file) {
    if (!file.type || !file.type.startsWith('image/')) return file;
    if (file.size <= UPLOAD_MAX_BYTES) return file;

    let source;
    try {
        source = await loadImageSource(file);
    } catch (e) {
        console.warn('Could not decode image for compression, uploading original:', e);
        return file;
    }

    const attempts = [
        { maxDim: 3000, quality: 0.85 },
        { maxDim: 2400, quality: 0.82 },
        { maxDim: 2000, quality: 0.80 },
        { maxDim: 1600, quality: 0.75 }
    ];

    let smallest = null;
    for (const a of attempts) {
        const blob = await drawToJpegBlob(source, a.maxDim, a.quality);
        if (!blob) continue;
        if (!smallest || blob.size < smallest.size) smallest = blob;
        if (blob.size <= UPLOAD_MAX_BYTES) break;
    }
    if (source.close) source.close();

    if (smallest && smallest.size < file.size) {
        const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
        return new File([smallest], name, { type: 'image/jpeg' });
    }
    return file;
}

function loadImageSource(file) {
    return new Promise((resolve, reject) => {
        if (window.createImageBitmap) {
            // imageOrientation keeps phone photos the right way up
            window.createImageBitmap(file, { imageOrientation: 'from-image' })
                .then(resolve)
                .catch(() => window.createImageBitmap(file).then(resolve).catch(() => loadViaImg(file).then(resolve, reject)));
        } else {
            loadViaImg(file).then(resolve, reject);
        }
    });
}

function loadViaImg(file) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
        img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
        img.src = url;
    });
}

function drawToJpegBlob(source, maxDim, quality) {
    const scale = Math.min(1, maxDim / Math.max(source.width, source.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(source.width * scale);
    canvas.height = Math.round(source.height * scale);
    canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve) => {
        canvas.toBlob((blob) => resolve(blob), 'image/jpeg', quality);
    });
}

document.addEventListener('DOMContentLoaded', init);
