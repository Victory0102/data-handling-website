// 1. Global file pointer
let uploadedFile = null;

// IndexedDB setup
const dbName = 'FileDB';
const storeName = 'files';

function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(dbName, 1);
        request.onupgradeneeded = function(event) {
            const db = event.target.result;
            if (!db.objectStoreNames.contains(storeName)) {
                db.createObjectStore(storeName);
            }
        };
        request.onsuccess = function(event) {
            resolve(event.target.result);
        };
        request.onerror = function(event) {
            reject(event.target.error);
        };
    });
}

async function storeFile(file) {
    const db = await openDB();
    const transaction = db.transaction([storeName], 'readwrite');
    const store = transaction.objectStore(storeName);
    store.put(file, 'uploadedFile');
    return new Promise((resolve, reject) => {
        transaction.oncomplete = resolve;
        transaction.onerror = reject;
    });
}

async function retrieveFile() {
    const db = await openDB();
    const transaction = db.transaction([storeName], 'readonly');
    const store = transaction.objectStore(storeName);
    const request = store.get('uploadedFile');
    return new Promise((resolve, reject) => {
        request.onsuccess = function() {
            resolve(request.result);
        };
        request.onerror = reject;
    });
}

async function deleteFile() {
    const db = await openDB();
    const transaction = db.transaction([storeName], 'readwrite');
    const store = transaction.objectStore(storeName);
    store.delete('uploadedFile');
    return new Promise((resolve, reject) => {
        transaction.oncomplete = resolve;
        transaction.onerror = reject;
    });
}

// Scrub NaN/Infinity from raw JSON text before parsing
function safeParseJSON(text) {
    const clean = text
        .replace(/:\s*NaN/g, ': null')
        .replace(/:\s*Infinity/g, ': null')
        .replace(/:\s*-Infinity/g, ': null');
    return JSON.parse(clean);
}

// Ensure DOM is ready before accessing elements
function setupUploadHandler() {
    const uploadBtn = document.getElementById('uploadBtn');
    const fileInput = document.getElementById('getfile');

    if (uploadBtn && fileInput) {
        uploadBtn.addEventListener('click', function(e) {
            e.preventDefault();
            fileInput.click();
        });

        fileInput.addEventListener('change', async function() {
        if (this.files && this.files[0]) {
            uploadedFile = this.files[0];
            console.log("File selected! Name:", uploadedFile.name);

            const formData = new FormData();
            formData.append('file', uploadedFile);

            try {
                const response = await fetch('/upload', {
                    method: 'POST',
                    body: formData
                });

                // Get raw text so we can scrub before parsing
                const rawText = await response.text();

                // Log what Flask actually sent — paste this in your console if errors occur
                console.log("Raw Flask response:", rawText.substring(0, 500));

                if (response.ok) {
                    const data = safeParseJSON(rawText);
                    sessionStorage.setItem('uploadResult', JSON.stringify(data));
                    window.location.href = '/uploadfilepage';
                } else {
                    const error = safeParseJSON(rawText);
                    alert('Upload failed: ' + (error.error || 'Unknown error'));
                }

            } catch (error) {
                console.error('Error uploading file:', error);
                alert('Error uploading file: ' + error.message);
            }
            }
        });
    }
}

// Initialize on DOM ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupUploadHandler);
} else {
    setupUploadHandler();
}

// Upload page — display results
if (window.location.pathname.includes('uploadfilepage')) {
    const rawResult = sessionStorage.getItem('uploadResult');
    if (rawResult) {
        let data;
        try {
            data = safeParseJSON(rawResult);
        } catch (e) {
            console.error('Failed to parse upload result:', e);
            data = null;
        }

        if (data) {
            console.log("Upload result:", data);

            const resultsDiv = document.getElementById('results');
            if (resultsDiv) {
                let html = `
                    <h2>File: ${data.filename}</h2>
                    <p><strong>Shape:</strong> ${data.shape[0]} rows × ${data.shape[1]} columns</p>
                    <h3>Columns:</h3>
                    <ul>
                        ${data.columns.map(col => `<li><strong>${col}</strong>: ${data.dtypes[col]}</li>`).join('')}
                    </ul>
                `;

                if (data.averages && Object.keys(data.averages).length > 0) {
                    html += '<h3>Column Averages:</h3><ul>';
                    for (const [col, avg] of Object.entries(data.averages)) {
                        html += `<li><strong>${col}</strong>: ${avg !== null ? avg : 'N/A'}</li>`;
                    }
                    html += '</ul>';
                }

                html += `
                    <h3>Sample Data (First 5 rows):</h3>
                    <pre style="background: #f5f5f5; padding: 15px; border-radius: 5px; overflow-x: auto;">${JSON.stringify(data.head, null, 2)}</pre>
                `;

                resultsDiv.innerHTML = html;
            }
        }

        sessionStorage.removeItem('uploadResult');
    }
}

async function pickFile() {
    const db = await idb.openDB("myDB", 1);
    const file = await db.get("files", "uploadedFile");

    const formData = new FormData();
    formData.append("file", file, file.name || "uploaded.dat");

    const response = await fetch("/process-data", {
        method: "POST",
        body: formData
    });

    const rawText = await response.text();
    const result = safeParseJSON(rawText);
    console.log(result);
}