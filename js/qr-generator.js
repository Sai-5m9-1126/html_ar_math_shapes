(function() {
    'use strict';

    // Global namespace
    window.App = window.App || {};

    let currentQRCode = null;
    let printQueue = []; // list of shapes to print: { type, params, id, label }

    // DOM references
    let refs = {};

    function initQRGenerator() {
        refs = {
            shapeType: document.getElementById('qrShapeType'),
            paramsContainer: document.getElementById('qrParamsContainer'),
            shapeId: document.getElementById('qrShapeId'),
            btnGenerate: document.getElementById('btnGenerateQR'),
            previewBox: document.getElementById('qrPreviewBox'),
            dataString: document.getElementById('qrDataString'),
            actions: document.getElementById('qrActions'),
            btnDownload: document.getElementById('btnDownloadQR'),
            btnPrint: document.getElementById('btnPrintQR'),
            starterGrid: document.getElementById('starterPackGrid'),
            
            // Print sheet elements
            printSheetContainer: document.getElementById('printSheetContainer')
        };

        if (refs.shapeType) refs.shapeType.addEventListener('change', updateQRParamsInputs);
        if (refs.btnGenerate) refs.btnGenerate.addEventListener('click', generateSingleQR);
        if (refs.btnDownload) refs.btnDownload.addEventListener('click', downloadSingleQR);
        if (refs.btnPrint) refs.btnPrint.addEventListener('click', printSingleQR);

        updateQRParamsInputs();
        renderStarterPack();
        setupBatchPrintUI();
    }

    // Starter pack shapes list (9 shapes for complete curriculum)
    const starterPack = [
        { type: 'circle', params: [5], id: 'c1', label: 'Circle r=5' },
        { type: 'circle', params: [3], id: 'c2', label: 'Circle r=3' },
        { type: 'rectangle', params: [6, 4], id: 'r1', label: 'Rect 6×4' },
        { type: 'rectangle', params: [8, 3], id: 'r2', label: 'Rect 8×3' },
        { type: 'square', params: [4], id: 's1', label: 'Square 4×4' },
        { type: 'square', params: [5], id: 's2', label: 'Square 5×5' },
        { type: 'triangle', params: [3, 4, 5], id: 't1', label: 'Triangle 3,4,5' },
        { type: 'triangle', params: [5, 5, 5], id: 't2', label: 'Triangle 5,5,5' },
        { type: 'parallelogram', params: [6, 4, 4.5], id: 'p1', label: 'Parall 6×4' },
        { type: 'trapezoid', params: [4, 7, 4], id: 'tz1', label: 'Trapezoid 4,7,4' },
        { type: 'pentagon', params: [4], id: 'pent1', label: 'Pentagon s=4' },
        { type: 'hexagon', params: [3.5], id: 'hex1', label: 'Hexagon s=3.5' },
        { type: 'ellipse', params: [5, 3], id: 'el1', label: 'Ellipse 5×3' }
    ];

    function renderStarterPack() {
        if (!refs.starterGrid) return;

        let html = '';
        starterPack.forEach(item => {
            html += `
                <div class="pack-item" data-type="${item.type}" data-params="${item.params.join(',')}" data-id="${item.id}" style="position:relative; overflow:hidden;">
                    <div style="display:flex; align-items:center; gap:8px; width:100%;">
                        <span class="shape-dot" style="background:${App.shapes.getColorForShape(item.type, 0)}"></span>
                        <span style="font-weight:500; font-size:12.5px;">${item.label}</span>
                    </div>
                </div>
            `;
        });
        refs.starterGrid.innerHTML = html;

        // Bind clicks to generate single QR instantly
        refs.starterGrid.querySelectorAll('.pack-item').forEach(el => {
            el.addEventListener('click', () => {
                App.sound.tick();
                refs.shapeType.value = el.dataset.type;
                updateQRParamsInputs();

                const params = el.dataset.params.split(',');
                // Short timeout to let DOM render inputs before assigning values
                setTimeout(() => {
                    const inputs = refs.paramsContainer.querySelectorAll('input');
                    inputs.forEach((input, idx) => {
                        if (params[idx]) input.value = params[idx];
                    });
                    refs.shapeId.value = el.dataset.id;
                    generateSingleQR();
                }, 50);
            });
        });
    }

    // Dynamic parameter form controls
    function updateQRParamsInputs() {
        if (!refs.paramsContainer) return;
        const type = refs.shapeType.value;
        let html = '';

        switch (type) {
            case 'circle':
                html = `<div class="form-group"><label for="qrParam1">Radius (r)</label><input type="number" id="qrParam1" min="1" step="0.5" value="5" /></div>`;
                break;
            case 'rectangle':
                html = `
                    <div class="form-row">
                        <div class="form-group"><label for="qrParam1">Length (l)</label><input type="number" id="qrParam1" min="1" step="0.5" value="6" /></div>
                        <div class="form-group"><label for="qrParam2">Width (w)</label><input type="number" id="qrParam2" min="1" step="0.5" value="4" /></div>
                    </div>`;
                break;
            case 'square':
                html = `<div class="form-group"><label for="qrParam1">Side Length (s)</label><input type="number" id="qrParam1" min="1" step="0.5" value="4" /></div>`;
                break;
            case 'triangle':
                html = `
                    <div class="form-row">
                        <div class="form-group"><label for="qrParam1">Side A</label><input type="number" id="qrParam1" min="1" step="0.5" value="3" /></div>
                        <div class="form-group"><label for="qrParam2">Side B (Base)</label><input type="number" id="qrParam2" min="1" step="0.5" value="4" /></div>
                    </div>
                    <div class="form-group"><label for="qrParam3">Side C</label><input type="number" id="qrParam3" min="1" step="0.5" value="5" /></div>`;
                break;
            case 'parallelogram':
                html = `
                    <div class="form-row">
                        <div class="form-group"><label for="qrParam1">Base (b)</label><input type="number" id="qrParam1" min="1" step="0.5" value="5" /></div>
                        <div class="form-group"><label for="qrParam2">Height (h)</label><input type="number" id="qrParam2" min="1" step="0.5" value="3" /></div>
                    </div>
                    <div class="form-group"><label for="qrParam3">Slant Side (s)</label><input type="number" id="qrParam3" min="1" step="0.5" value="3.5" /></div>`;
                break;
            case 'trapezoid':
                html = `
                    <div class="form-row">
                        <div class="form-group"><label for="qrParam1">Top Base (a)</label><input type="number" id="qrParam1" min="1" step="0.5" value="3" /></div>
                        <div class="form-group"><label for="qrParam2">Bottom Base (b)</label><input type="number" id="qrParam2" min="1" step="0.5" value="5" /></div>
                    </div>
                    <div class="form-group"><label for="qrParam3">Height (h)</label><input type="number" id="qrParam3" min="1" step="0.5" value="3" /></div>`;
                break;
            case 'pentagon':
                html = `<div class="form-group"><label for="qrParam1">Side Length (s)</label><input type="number" id="qrParam1" min="1" step="0.5" value="4" /></div>`;
                break;
            case 'hexagon':
                html = `<div class="form-group"><label for="qrParam1">Side Length (s)</label><input type="number" id="qrParam1" min="1" step="0.5" value="3.5" /></div>`;
                break;
            case 'ellipse':
                html = `
                    <div class="form-row">
                        <div class="form-group"><label for="qrParam1">Semi-Major (a)</label><input type="number" id="qrParam1" min="1" step="0.5" value="5" /></div>
                        <div class="form-group"><label for="qrParam2">Semi-Minor (b)</label><input type="number" id="qrParam2" min="1" step="0.5" value="3" /></div>
                    </div>`;
                break;
        }
        refs.paramsContainer.innerHTML = html;
    }

    // Get shape data string representation
    function getQRDataString() {
        const type = refs.shapeType.value;
        const idRaw = refs.shapeId.value.trim();
        const id = idRaw || `${type[0]}${Date.now().toString(36).slice(-4)}`;

        const inputs = refs.paramsContainer.querySelectorAll('input');
        const params = [];
        inputs.forEach(input => {
            params.push(parseFloat(input.value) || 0);
        });

        let parts = ['shape', type, ...params, id];
        return parts.join(':');
    }

    function generateSingleQR() {
        const dataStr = getQRDataString();
        refs.previewBox.innerHTML = '';
        refs.dataString.textContent = dataStr;
        refs.dataString.style.display = 'block';
        refs.actions.style.display = 'flex';

        try {
            currentQRCode = new QRCode(refs.previewBox, {
                text: dataStr,
                width: 150,
                height: 150,
                colorDark: '#1e0a3c',
                colorLight: '#ffffff',
                correctLevel: QRCode.CorrectLevel.M
            });
            App.sound.success();
            App.showToast('🔲 QR Code generated!', 'success');
        } catch (e) {
            console.error(e);
            refs.previewBox.innerHTML = '<span class="text-muted">Loading QR Library...</span>';
            App.sound.error();
            App.showToast('⏳ QR Engine still loading, try again', 'info');
        }
    }

    function downloadSingleQR() {
        App.sound.tick();
        const canvasEl = refs.previewBox.querySelector('canvas');
        const imgEl = refs.previewBox.querySelector('img');
        let dataURL;

        if (canvasEl) {
            dataURL = canvasEl.toDataURL('image/png');
        } else if (imgEl) {
            dataURL = imgEl.src;
        } else {
            App.showToast('Generate a QR code first', 'info');
            return;
        }

        const a = document.createElement('a');
        a.href = dataURL;
        a.download = `shapelab-qr-${refs.shapeType.value}-${Date.now()}.png`;
        a.click();
        App.showToast('📥 QR code downloaded!', 'success');
    }

    function printSingleQR() {
        App.sound.tick();
        const canvasEl = refs.previewBox.querySelector('canvas');
        const imgEl = refs.previewBox.querySelector('img');
        let src;

        if (canvasEl) src = canvasEl.toDataURL();
        else if (imgEl) src = imgEl.src;
        else { App.showToast('Generate a QR code first', 'info'); return; }

        const printWin = window.open('', '_blank');
        printWin.document.write(`
            <html>
            <head>
                <title>ShapeLab AR - Print QR</title>
                <style>
                    body { font-family: system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; margin: 0; background: #fff; }
                    .qr-card { text-align: center; border: 2.5px dashed #6d28d9; border-radius: 20px; padding: 36px; max-width: 280px; }
                    img { width: 180px; height: 180px; margin: 15px 0; }
                    h2 { margin: 0; font-size: 20px; color: #1e0a3c; }
                    code { background: #f1f5f9; padding: 6px 12px; border-radius: 6px; font-size: 13px; display: block; word-break: break-all; margin-top: 10px; }
                    p { color: #64748b; font-size: 12px; margin: 12px 0 0 0; }
                </style>
            </head>
            <body>
                <div class="qr-card">
                    <h2>🧊 ShapeLab AR Card</h2>
                    <img src="${src}" />
                    <code>${refs.dataString.textContent}</code>
                    <p>Cut out and attach to real object</p>
                </div>
                <script>setTimeout(() => { window.print(); window.close(); }, 500);<\/script>
            </body>
            </html>
        `);
    }

    // ─── BATCH WORKSHEETS GENERATOR ───
    function setupBatchPrintUI() {
        const formCard = refs.previewBox.closest('.qr-form-card').parentElement;

        // Append printable sheet builder container
        const managerCard = document.createElement('div');
        managerCard.className = 'qr-form-card';
        managerCard.style.marginTop = '16px';
        managerCard.innerHTML = `
            <h3>🖨 Printable Shape Sheets</h3>
            <p class="text-muted" style="margin-bottom: 12px;">Add shapes to your print queue and print them as sheets of cards for class activities.</p>
            
            <div id="printQueueContainer" style="margin-bottom: 14px;">
                <div class="text-muted text-center" style="padding: 10px; border: 1.5px dashed var(--c-border); border-radius: var(--r-sm);">
                    Queue is empty. Select shapes below to add them.
                </div>
            </div>
            
            <div style="display:flex; gap:8px;">
                <button class="btn btn-outline" id="btnAddToQueue" style="flex:1;">➕ Add Custom Shape</button>
                <button class="btn btn-primary" id="btnPrintQueue" disabled style="flex:1; justify-content:center;">🖨 Print Sheet (<span id="printQueueCount">0</span>)</button>
            </div>

            <div style="margin-top: 14px; display: flex; gap: 8px;">
                <button class="btn btn-outline" id="btnAddStarterToQueue" style="width: 100%; justify-content: center;">📦 Add Starter Pack (All 13)</button>
                <button class="btn btn-danger" id="btnClearQueue" style="display: none;">🗑 Clear Queue</button>
            </div>
        `;

        formCard.appendChild(managerCard);

        // Bind worksheet manager buttons
        document.getElementById('btnAddToQueue').addEventListener('click', addCustomToQueue);
        document.getElementById('btnPrintQueue').addEventListener('click', generatePrintSheet);
        document.getElementById('btnAddStarterToQueue').addEventListener('click', addStarterPackToQueue);
        document.getElementById('btnClearQueue').addEventListener('click', () => {
            App.sound.tick();
            printQueue = [];
            updateQueueUI();
            App.showToast('Print queue cleared', 'info');
        });
    }

    function updateQueueUI() {
        const container = document.getElementById('printQueueContainer');
        const printBtn = document.getElementById('btnPrintQueue');
        const countText = document.getElementById('printQueueCount');
        const clearBtn = document.getElementById('btnClearQueue');

        countText.textContent = printQueue.length;

        if (printQueue.length === 0) {
            container.innerHTML = `
                <div class="text-muted text-center" style="padding: 10px; border: 1.5px dashed var(--c-border); border-radius: var(--r-sm);">
                    Queue is empty. Select shapes below to add them.
                </div>`;
            printBtn.disabled = true;
            clearBtn.style.display = 'none';
            return;
        }

        printBtn.disabled = false;
        clearBtn.style.display = 'block';

        let html = '<div style="display:grid; gap:6px; max-height:180px; overflow-y:auto; padding-right:4px;">';
        printQueue.forEach((item, index) => {
            html += `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:6px 10px; background:var(--c-surface); border:1px solid var(--c-border); border-radius:var(--r-sm); font-size:12.5px;">
                    <span style="display:flex; align-items:center; gap:6px;">
                        <span class="shape-dot" style="background:${App.shapes.getColorForShape(item.type, index)}"></span>
                        <strong>${item.label}</strong>
                    </span>
                    <button class="remove-queue-btn" data-index="${index}" style="background:none; border:none; color:var(--c-text-muted); cursor:pointer; font-size:14px; padding:0 4px;">✕</button>
                </div>
            `;
        });
        html += '</div>';
        container.innerHTML = html;

        // Bind item removals
        container.querySelectorAll('.remove-queue-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                App.sound.tick();
                const idx = parseInt(btn.dataset.index);
                printQueue.splice(idx, 1);
                updateQueueUI();
            });
        });
    }

    function addCustomToQueue() {
        const type = refs.shapeType.value;
        const dataStr = getQRDataString();
        const parsed = App.shapes.parseQRCode(dataStr);
        if (!parsed) {
            App.sound.error();
            App.showToast('Invalid custom parameters', 'error');
            return;
        }
        
        App.sound.tick();
        const shape = App.shapes.createShape(type, parsed.params, parsed.id);
        
        printQueue.push({
            type: shape.type,
            params: shape.params,
            id: shape.id,
            label: shape.label,
            dataString: dataStr
        });
        updateQueueUI();
        App.showToast(`Added ${type} to print queue`, 'success');
    }

    function addStarterPackToQueue() {
        App.sound.tick();
        starterPack.forEach(item => {
            // check for duplicates in queue
            if (!printQueue.some(q => q.id === item.id)) {
                let parts = ['shape', item.type, ...item.params, item.id];
                printQueue.push({
                    type: item.type,
                    params: item.params,
                    id: item.id,
                    label: item.label,
                    dataString: parts.join(':')
                });
            }
        });
        updateQueueUI();
        App.showToast('Added all starter pack shapes to queue', 'success');
    }

    // Generates a beautiful HTML layout and opens browser print dialog
    function generatePrintSheet() {
        App.sound.tick();
        if (printQueue.length === 0) return;

        // Open a blank print container window
        const printWin = window.open('', '_blank');
        
        let cardsHTML = '';
        
        // Write layout skeleton
        printWin.document.write(`
            <html>
            <head>
                <title>ShapeLab AR - Class Printable Sheet</title>
                <style>
                    body { font-family: system-ui, -apple-system, sans-serif; margin: 0; padding: 20px; background: #fff; color: #1e1e24; }
                    h1 { text-align: center; color: #6d28d9; font-size: 24px; margin-bottom: 5px; }
                    p.sub { text-align: center; color: #64748b; font-size: 13px; margin: 0 0 20px 0; }
                    .grid-sheet { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; page-break-inside: auto; }
                    .card { border: 2px dashed #94a3b8; border-radius: 16px; padding: 16px; display: flex; flex-direction: column; align-items: center; justify-content: space-between; page-break-inside: avoid; min-height: 280px; position: relative; box-sizing: border-box; }
                    .card-header { font-size: 14px; font-weight: bold; color: #4c1d95; text-align: center; margin-bottom: 6px; }
                    .shape-preview-svg { width: 70px; height: 70px; margin: 6px 0; display: flex; align-items: center; justify-content: center; }
                    .qr-box { width: 110px; height: 110px; margin: 8px 0; display: flex; align-items: center; justify-content: center; }
                    .qr-box canvas, .qr-box img { max-width: 100%; max-height: 100%; }
                    .qr-string { font-family: monospace; font-size: 10px; color: #6d28d9; background: #f1f5f9; padding: 4px 8px; border-radius: 4px; max-width: 100%; word-break: break-all; text-align: center; margin-top: 4px; }
                    .card-footer { font-size: 10.5px; color: #64748b; text-align: center; margin-top: 6px; border-top: 1px solid #f1f5f9; width: 100%; padding-top: 6px; }
                    
                    /* SVG geometry styling */
                    svg { overflow: visible; }
                    polygon, rect, circle, ellipse { fill: none; stroke-width: 2.5; }
                </style>
                <script src="https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js"><\/script>
            </head>
            <body>
                <h1>🧊 ShapeLab AR Teacher Sheet</h1>
                <p class="sub">Cut out cards, stick them on physical shapes in the classroom, and scan using the app!</p>
                <div class="grid-sheet" id="sheetGrid"></div>
            </body>
            </html>
        `);

        // Generate printable cards inside the print window
        printQueue.forEach((item, index) => {
            const grid = printWin.document.getElementById('sheetGrid');
            const card = printWin.document.createElement('div');
            card.className = 'card';
            
            const shapeColor = App.shapes.getColorForShape(item.type, index);

            // Generate an SVG preview icon for the shape
            let svgContent = '';
            switch (item.type) {
                case 'circle':
                    svgContent = `<circle cx="35" cy="35" r="28" stroke="${shapeColor}" />`;
                    break;
                case 'rectangle':
                    svgContent = `<rect x="10" y="20" width="50" height="30" rx="4" stroke="${shapeColor}" />`;
                    break;
                case 'square':
                    svgContent = `<rect x="15" y="15" width="40" height="40" rx="4" stroke="${shapeColor}" />`;
                    break;
                case 'triangle':
                    svgContent = `<polygon points="35,10 10,55 60,55" stroke="${shapeColor}" />`;
                    break;
                case 'parallelogram':
                    svgContent = `<polygon points="20,20 60,20 50,50 10,50" stroke="${shapeColor}" />`;
                    break;
                case 'trapezoid':
                    svgContent = `<polygon points="25,20 45,20 60,50 10,50" stroke="${shapeColor}" />`;
                    break;
                case 'pentagon':
                    svgContent = `<polygon points="35,10 60,28 50,58 20,58 10,28" stroke="${shapeColor}" />`;
                    break;
                case 'hexagon':
                    svgContent = `<polygon points="35,10 58,22 58,48 35,60 12,48 12,22" stroke="${shapeColor}" />`;
                    break;
                case 'ellipse':
                    svgContent = `<ellipse cx="35" cy="35" rx="30" ry="18" stroke="${shapeColor}" />`;
                    break;
            }

            card.innerHTML = `
                <div class="card-header">${item.label}</div>
                <div class="shape-preview-svg">
                    <svg width="70" height="70" viewBox="0 0 70 70">
                        ${svgContent}
                    </svg>
                </div>
                <div class="qr-box" id="qr-dest-${index}"></div>
                <div class="qr-string">${item.dataString}</div>
                <div class="card-footer">
                    <span>📐 ShapeLab AR Geometry Card</span>
                </div>
            `;
            grid.appendChild(card);

            // Render QR code inside card using the child window's qrcode library
            printWin.document.write(`
                <script>
                    new QRCode(document.getElementById('qr-dest-${index}'), {
                        text: "${item.dataString}",
                        width: 100,
                        height: 100,
                        colorDark: "#150a1e",
                        colorLight: "#ffffff",
                        correctLevel: QRCode.CorrectLevel.M
                    });
                <\/script>
            `);
        });

        // Trigger native print flow inside child window
        printWin.document.write(`
            <script>
                setTimeout(() => {
                    window.print();
                    window.close();
                }, 1000);
            <\/script>
        `);
    }

    // Expose APIs
    App.qrGenerator = {
        init: initQRGenerator,
        updateParams: updateQRParamsInputs,
        generate: generateSingleQR,
        printQueue: printQueue,
        updateQueueUI: updateQueueUI
    };
})();
