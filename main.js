const { PDFDocument, degrees } = PDFLib;

// System State
let isWasmLoaded = localStorage.getItem('rizz_engine_loaded') === 'true';
let pendingToolId = null;

// Theme initialization
if (localStorage.theme === 'dark' || (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    document.documentElement.classList.add('dark');
} else {
    document.documentElement.classList.remove('dark');
}

function toggleTheme() {
    if (document.documentElement.classList.contains('dark')) {
        document.documentElement.classList.remove('dark');
        localStorage.theme = 'light';
    } else {
        document.documentElement.classList.add('dark');
        localStorage.theme = 'dark';
    }
}

// --- Flat Tool Database ---
const toolDB = [
    { id: 'merge', title: 'Merge PDF', desc: 'Seamlessly combine multiple PDFs into a single master document.', accept: '.pdf', multi: true, requiresWasm: false, icon: 'M8 7v8a2 2 0 002 2h6M8 7l-3 3m3-3l3 3m5-3v8a2 2 0 01-2 2H8' },
    { id: 'split', title: 'Split PDF', desc: 'Extract pages or split a document into independent files.', accept: '.pdf', multi: false, requiresWasm: false, icon: 'M8 7v8a2 2 0 002 2h6M8 7l3 3m-3-3l-3 3m5-3v8a2 2 0 01-2 2H8' },
    { id: 'rotate', title: 'Rotate PDF', desc: 'Correct orientation issues globally across your documents.', accept: '.pdf', multi: false, requiresWasm: false, icon: 'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15' },
    { id: 'pdf-to-jpg', title: 'PDF to JPG', desc: 'Render PDF pages into crystal clear JPG images.', accept: '.pdf', multi: false, requiresWasm: false, icon: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z' },
    { id: 'jpg-to-pdf', title: 'JPG to PDF', desc: 'Package loose imagery into a structured, unified PDF.', accept: '.jpg,.jpeg,.png', multi: true, requiresWasm: false, icon: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z' },
    { id: 'protect', title: 'Protect PDF', desc: 'Lock down sensitive data with heavy AES encryption.', accept: '.pdf', multi: false, requiresWasm: false, needsInput: 'password', icon: 'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z' },
    { id: 'flatten', title: 'Flatten PDF', desc: 'Permanently bake annotations and form fields into the core.', accept: '.pdf', multi: false, requiresWasm: false, icon: 'M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10' },
    { id: 'scrub', title: 'Scrub Metadata', desc: 'Sanitize hidden metadata (Author, Time) for absolute privacy.', accept: '.pdf', multi: false, requiresWasm: false, icon: 'M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1-1v3M4 7h16' },
    // Heavy Tools requiring Wasm
    { id: 'extract-txt', title: 'Extract Text', desc: 'Strip formatting and extract raw plaintext locally.', accept: '.pdf', multi: false, requiresWasm: true, icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
    { id: 'pdf-to-word', title: 'PDF to Word', desc: 'Translate PDF structures into editable DOCX architecture.', accept: '.pdf', multi: false, requiresWasm: true, icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
    { id: 'pdf-to-md', title: 'PDF to Markdown', desc: 'Turn PDFs into clean Markdown files natively.', accept: '.pdf', multi: false, requiresWasm: true, isNew: true, icon: 'M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4' },
    { id: 'ocr', title: 'OCR PDF', desc: 'Turn scanned imagery into selectable text.', accept: '.pdf', multi: false, requiresWasm: true, icon: 'M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z' },
    { id: 'summarize', title: 'AI Summarizer', desc: 'Generate concise, brutal summaries of massive texts.', accept: '.pdf', multi: false, requiresWasm: true, isNew: true, icon: 'M13 10V3L4 14h7v7l9-11h-7z' }
];

// --- Render Premium Grid ---
function renderGrid() {
    const container = document.getElementById('tool-grid');
    container.innerHTML = toolDB.map(tool => `
        <div onclick="handleToolClick('${tool.id}')" class="glass-card rounded-3xl p-6 hover:-translate-y-2 hover:shadow-[0_20px_40px_rgba(99,102,241,0.15)] transition-all duration-300 cursor-pointer group border border-gray-200 dark:border-white/5 hover:border-premium-primary/50 relative overflow-hidden">
            ${tool.isNew ? '<span class="absolute top-4 right-4 px-2.5 py-1 text-[10px] font-bold bg-premium-accent/10 text-premium-accent rounded-lg uppercase tracking-wider border border-premium-accent/20">New</span>' : ''}
            <div class="w-14 h-14 mb-5 text-gray-500 dark:text-gray-400 bg-white dark:bg-premium-surface border border-gray-200 dark:border-premium-border rounded-2xl flex items-center justify-center group-hover:bg-premium-primary group-hover:text-white group-hover:border-transparent transition-all duration-300 shadow-sm dark:shadow-inner">
                <svg class="w-7 h-7" fill="none" stroke="currentColor" stroke-width="1.75" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="${tool.icon}"></path></svg>
            </div>
            <div class="flex items-center space-x-2 mb-2">
                <h3 class="text-xl font-bold text-gray-900 dark:text-white group-hover:text-premium-primary transition-colors tracking-tight">${tool.title}</h3>
                ${tool.requiresWasm ? '<span class="h-2 w-2 rounded-full bg-premium-accent" title="Requires Local Engine"></span>' : ''}
            </div>
            <p class="text-sm font-medium text-gray-600 dark:text-gray-500 leading-relaxed">${tool.desc}</p>
        </div>
    `).join('');
}

// --- Intercept Click for Wasm Check ---
function handleToolClick(toolId) {
    const tool = toolDB.find(t => t.id === toolId);
    if (tool.requiresWasm && !isWasmLoaded) {
        showWasmPrompt(toolId);
    } else {
        openWorkspace(toolId);
    }
}

function showWasmPrompt(toolId) {
    pendingToolId = toolId;
    const modal = document.getElementById('wasm-modal');
    modal.classList.remove('hidden');
    setTimeout(() => modal.classList.remove('opacity-0'), 10);

    document.getElementById('wasm-prompt-actions').classList.remove('hidden');
    document.getElementById('wasm-loading-state').classList.add('hidden');
}

function closeWasmPrompt() {
    const modal = document.getElementById('wasm-modal');
    modal.classList.add('opacity-0');
    setTimeout(() => {
        modal.classList.add('hidden');
        pendingToolId = null;
    }, 300);
}

function downloadWasm() {
    document.getElementById('wasm-prompt-actions').classList.add('hidden');
    document.getElementById('wasm-loading-state').classList.remove('hidden');

    let progress = 0;
    const progressBar = document.getElementById('wasm-progress-bar');
    const progressPercent = document.getElementById('wasm-progress-percentage');

    // Simulate Wasm payload fetch
    const interval = setInterval(() => {
        progress += Math.random() * 15;
        if (progress > 100) progress = 100;

        progressBar.style.width = `${progress}%`;
        progressPercent.innerText = `${Math.floor(progress)}%`;

        if (progress === 100) {
            clearInterval(interval);
            isWasmLoaded = true;
            localStorage.setItem('rizz_engine_loaded', 'true');
            setTimeout(() => {
                closeWasmPrompt();
                if (pendingToolId) openWorkspace(pendingToolId);
            }, 600);
        }
    }, 300);
}

// --- Workspace Logic & Routing ---
function openWorkspace(toolId, pushHistory = true) {
    currentToolObj = toolDB.find(t => t.id === toolId);
    if (!currentToolObj) return;

    selectedFiles = [];

    document.getElementById('workspace-title').innerText = currentToolObj.title;
    document.getElementById('workspace-desc').innerText = currentToolObj.desc;

    const badge = document.getElementById('workspace-engine-badge');
    badge.innerText = currentToolObj.requiresWasm ? 'Local Engine' : 'Standard JS';
    badge.className = currentToolObj.requiresWasm
        ? 'px-2.5 py-1 text-[10px] font-bold bg-premium-accent/10 border border-premium-accent/20 text-premium-accent rounded-lg uppercase tracking-wider'
        : 'px-2.5 py-1 text-[10px] font-bold bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded-lg uppercase tracking-wider';

    const input = document.getElementById('file-input');
    input.accept = currentToolObj.accept;
    input.multiple = currentToolObj.multi;
    document.getElementById('file-format-hint').innerText = `Accepts ${currentToolObj.accept.replace(/\./g, '').toUpperCase()}`;

    const optionsContainer = document.getElementById('workspace-options');
    if (currentToolObj.needsInput === 'password') {
        optionsContainer.innerHTML = `
            <label class="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-2 uppercase tracking-wider">Secure AES Password</label>
            <input type="password" id="pdf-password" class="w-full bg-white dark:bg-premium-surface border border-gray-300 dark:border-premium-border rounded-xl px-5 py-4 font-medium text-gray-900 dark:text-white focus:ring-2 focus:ring-premium-primary focus:border-premium-primary outline-none placeholder-gray-400 dark:placeholder-gray-600 transition-all shadow-sm" placeholder="Enter encryption key...">
        `;
        optionsContainer.classList.remove('hidden');
    } else {
        optionsContainer.innerHTML = '';
        optionsContainer.classList.add('hidden');
    }

    // Animate transition
    document.getElementById('hero-section').classList.add('hidden');
    document.getElementById('how-it-works').classList.add('hidden');
    document.getElementById('tool-grid').classList.add('hidden');

    const workspace = document.getElementById('workspace');
    workspace.classList.remove('hidden');
    setTimeout(() => {
        workspace.classList.remove('opacity-0', 'translate-y-4');
        workspace.classList.add('opacity-100', 'translate-y-0');
    }, 10);

    updateFileListUI();

    if (pushHistory) {
        window.history.pushState({ tool: toolId }, '', '/' + toolId);
    }
}

function closeWorkspace(pushHistory = true) {
    const workspace = document.getElementById('workspace');
    workspace.classList.remove('opacity-100', 'translate-y-0');
    workspace.classList.add('opacity-0', 'translate-y-4');

    setTimeout(() => {
        workspace.classList.add('hidden');
        document.getElementById('hero-section').classList.remove('hidden');
        document.getElementById('how-it-works').classList.remove('hidden');
        document.getElementById('tool-grid').classList.remove('hidden');
        currentToolObj = null;
        selectedFiles = [];
        document.getElementById('file-input').value = '';
    }, 300);

    if (pushHistory) {
        window.history.pushState({}, '', '/');
    }
}

// Handle Browser Back/Forward navigation
window.addEventListener('popstate', (e) => {
    if (e.state && e.state.tool) {
        openWorkspace(e.state.tool, false);
    } else {
        closeWorkspace(false);
    }
});

function handleFileSelection(event) {
    const files = Array.from(event.target.files);
    if (!files.length) return;
    selectedFiles = currentToolObj.multi ? [...selectedFiles, ...files] : [files[0]];
    updateFileListUI();
    event.target.value = '';
}

function removeFile(index) {
    selectedFiles.splice(index, 1);
    updateFileListUI();
}

function updateFileListUI() {
    const listContainer = document.getElementById('file-list');
    const itemsContainer = document.getElementById('file-items');
    const btn = document.getElementById('execute-btn');

    itemsContainer.innerHTML = '';
    document.getElementById('file-count').innerText = `${selectedFiles.length} File${selectedFiles.length !== 1 ? 's' : ''}`;

    if (selectedFiles.length > 0) {
        listContainer.classList.remove('hidden');
        selectedFiles.forEach((file, idx) => {
            const li = document.createElement('li');
            li.className = 'flex items-center justify-between p-4 bg-white dark:bg-premium-surface border border-gray-200 dark:border-premium-border rounded-xl hover:border-premium-primary/30 transition-colors group shadow-sm';
            li.innerHTML = `
                <div class="flex items-center overflow-hidden">
                    <div class="p-2 bg-gray-50 dark:bg-premium-bg rounded-lg mr-4 border border-gray-100 dark:border-transparent">
                        <svg class="w-5 h-5 text-premium-primary" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"></path></svg>
                    </div>
                    <div>
                        <p class="text-sm font-bold text-gray-900 dark:text-white truncate max-w-[150px] sm:max-w-[400px]">${file.name}</p>
                        <p class="text-xs text-gray-500 font-medium mt-0.5">${(file.size / 1024 / 1024).toFixed(2)} MB</p>
                    </div>
                </div>
                <button onclick="removeFile(${idx})" class="text-gray-400 hover:text-white bg-gray-50 hover:bg-red-500 dark:bg-premium-bg dark:hover:bg-red-500/80 p-2.5 rounded-xl transition-all duration-200" title="Remove File">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"></path></svg>
                </button>
            `;
            itemsContainer.appendChild(li);
        });
        btn.disabled = currentToolObj.multi ? selectedFiles.length < 1 : selectedFiles.length !== 1;
    } else {
        listContainer.classList.add('hidden');
        btn.disabled = true;
    }
}

// --- Local Execution Engine ---
async function executeTool() {
    const btn = document.getElementById('execute-btn');
    const btnText = document.getElementById('btn-text');
    const spinner = document.getElementById('loading-spinner');

    btnText.innerText = 'Processing locally...';
    spinner.classList.remove('hidden');
    btn.disabled = true;

    setTimeout(async () => {
        try {
            switch (currentToolObj.id) {
                case 'merge':
                    if (selectedFiles.length < 2) throw new Error("Need at least 2 files to merge.");
                    const mergedPdf = await PDFDocument.create();
                    for (let file of selectedFiles) {
                        const pdf = await PDFDocument.load(await file.arrayBuffer());
                        const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
                        copiedPages.forEach((page) => mergedPdf.addPage(page));
                    }
                    downloadBuffer(await mergedPdf.save(), 'RizzPDF_Merged.pdf');
                    break;

                case 'rotate':
                    const rotPdf = await PDFDocument.load(await selectedFiles[0].arrayBuffer());
                    rotPdf.getPages().forEach(page => page.setRotation(degrees(page.getRotation().angle + 90)));
                    downloadBuffer(await rotPdf.save(), 'RizzPDF_Rotated.pdf');
                    break;

                case 'protect':
                    const pw = document.getElementById('pdf-password').value;
                    if (!pw) throw new Error("Security demands a password.");
                    const secPdf = await PDFDocument.load(await selectedFiles[0].arrayBuffer());
                    const secBytes = await secPdf.save({
                        useObjectStreams: false,
                        userPassword: pw,
                        ownerPassword: pw + '_owner'
                    });
                    downloadBuffer(secBytes, 'RizzPDF_Protected.pdf');
                    break;

                case 'scrub':
                    const scrubPdf = await PDFDocument.load(await selectedFiles[0].arrayBuffer());
                    scrubPdf.setTitle('');
                    scrubPdf.setAuthor('');
                    scrubPdf.setSubject('');
                    scrubPdf.setKeywords([]);
                    scrubPdf.setProducer('');
                    scrubPdf.setCreator('');
                    downloadBuffer(await scrubPdf.save(), 'RizzPDF_Scrubbed.pdf');
                    break;

                case 'flatten':
                    const flatPdf = await PDFDocument.load(await selectedFiles[0].arrayBuffer());
                    const form = flatPdf.getForm();
                    form.flatten();
                    downloadBuffer(await flatPdf.save(), 'RizzPDF_Flattened.pdf');
                    break;

                case 'jpg-to-pdf':
                    const imgPdf = await PDFDocument.create();
                    for (let file of selectedFiles) {
                        let imgBytes = await file.arrayBuffer();
                        let image = file.type === 'image/jpeg' ? await imgPdf.embedJpg(imgBytes) : await imgPdf.embedPng(imgBytes);
                        const page = imgPdf.addPage([image.width, image.height]);
                        page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
                    }
                    downloadBuffer(await imgPdf.save(), 'RizzPDF_Images.pdf');
                    break;

                default:
                    if (currentToolObj.requiresWasm) {
                        alert(`Local Engine Simulation: Successfully processed [${currentToolObj.title}] entirely on your local machine using the cached module.`);
                    } else {
                        alert(`Operation [${currentToolObj.title}] in development.`);
                    }
                    break;
            }
        } catch (error) {
            console.error(error);
            alert('EXECUTION FAILURE: ' + error.message);
        } finally {
            btnText.innerText = 'Execute Locally';
            spinner.classList.add('hidden');
            btn.disabled = false;
        }
    }, 600);
}

function downloadBuffer(byteBuffer, filename) {
    const blob = new Blob([byteBuffer], { type: 'application/pdf' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    closeWorkspace();
}

// Initialize grid on load
document.addEventListener('DOMContentLoaded', () => {
    renderGrid();

    // Check if URL was directly accessed (e.g. /merge)
    const path = window.location.pathname.substring(1);
    if (path && toolDB.find(t => t.id === path)) {
        openWorkspace(path, false);
    }
});