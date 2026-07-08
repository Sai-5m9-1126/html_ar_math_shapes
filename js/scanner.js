(function() {
    'use strict';

    // Global namespace
    window.App = window.App || {};

    let html5QrCode = null;
    let isScanning = false;
    let videoElement = null;
    let animationFrameId = null;

    // DOM references cached on init
    let refs = {};

    function initScanner() {
        refs = {
            arContainer: document.getElementById('ar-container'),
            btnStartAR: document.getElementById('btnStartAR'),
            btnStopAR: document.getElementById('btnStopAR'),
            btnClearAR: document.getElementById('btnClearAR'),
            btnAddDemoAR: document.getElementById('btnAddDemoAR'),
            statusText: document.getElementById('statusText'),
            statusDot: document.getElementById('statusDot'),
            cameraFallback: document.getElementById('cameraFallback'),
            scannedCount: document.getElementById('scannedCount'),
            scannedList: document.getElementById('scannedListContainer')
        };

        if (refs.btnStartAR) refs.btnStartAR.addEventListener('click', startARScanner);
        if (refs.btnStopAR) refs.btnStopAR.addEventListener('click', stopARScanner);
        if (refs.btnClearAR) refs.btnClearAR.addEventListener('click', clearAROverlay);
        if (refs.btnAddDemoAR) refs.btnAddDemoAR.addEventListener('click', addDemoAR);

        // Add Mock File Scan Listener inside Fallback
        setupFileScanner();
    }

    function setupFileScanner() {
        if (!refs.cameraFallback) return;

        // Create file upload input if it doesn't exist
        let fileInput = document.getElementById('qrFileInput');
        if (!fileInput) {
            const container = document.createElement('div');
            container.className = 'file-scan-container';
            container.style.cssText = 'margin-top: 10px; text-align: center;';
            
            const label = document.createElement('label');
            label.className = 'btn btn-outline';
            label.style.cssText = 'display: inline-flex; cursor: pointer;';
            label.innerHTML = '📁 Upload QR Image';
            
            fileInput = document.createElement('input');
            fileInput.type = 'file';
            fileInput.id = 'qrFileInput';
            fileInput.accept = 'image/*';
            fileInput.style.display = 'none';
            
            label.appendChild(fileInput);
            container.appendChild(label);
            refs.cameraFallback.appendChild(container);
        }

        fileInput.addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (!file) return;

            App.sound.tick();
            
            // Create a temp Html5Qrcode instance for file scanning
            const fileScanner = new Html5Qrcode('ar-container');
            refs.statusText.textContent = '⏳ Scanning file...';
            
            try {
                const decodedText = await fileScanner.scanFile(file, false);
                onScanSuccess(decodedText, null);
            } catch (err) {
                console.error(err);
                App.sound.error();
                App.showToast('❌ No valid QR code found in image', 'error');
                refs.statusText.textContent = 'Ready';
            } finally {
                fileScanner.clear(); // clean up the scanner instance
                fileInput.value = ''; // reset file input
            }
        });
    }

    async function startARScanner() {
        if (isScanning) return;
        App.sound.tick();

        try {
            refs.arContainer.innerHTML = '';
            
            // Re-inject required elements: Canvas Overlay, Scan Frame, Flash
            const overlay = document.createElement('div');
            overlay.id = 'ar-overlay';
            overlay.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:1;';
            
            const canvas = document.createElement('canvas');
            canvas.id = 'ar-canvas';
            canvas.style.cssText = 'width:100%;height:100%;display:block;';
            overlay.appendChild(canvas);

            const frame = document.createElement('div');
            frame.className = 'scan-frame';
            frame.innerHTML = `
                <div class="scan-corner tl"></div>
                <div class="scan-corner tr"></div>
                <div class="scan-corner bl"></div>
                <div class="scan-corner br"></div>
                <div class="scan-line"></div>
            `;

            const flash = document.createElement('div');
            flash.className = 'scan-flash';
            flash.id = 'scanFlash';

            refs.arContainer.appendChild(overlay);
            refs.arContainer.appendChild(frame);
            refs.arContainer.appendChild(flash);

            html5QrCode = new Html5Qrcode(refs.arContainer.id);
            const config = {
                fps: 15,
                qrbox: (w, h) => {
                    const boxSize = Math.min(w, h) * 0.6;
                    return { width: boxSize, height: boxSize };
                },
                aspectRatio: 1.333333 // 4:3
            };

            await html5QrCode.start(
                { facingMode: 'environment' },
                config,
                onScanSuccess,
                onScanError
            );

            videoElement = html5QrCode.getVideoElement();
            if (videoElement) {
                videoElement.style.width = '100%';
                videoElement.style.height = '100%';
                videoElement.style.objectFit = 'cover';
            }

            isScanning = true;
            if (refs.btnStartAR) refs.btnStartAR.disabled = true;
            if (refs.btnStopAR) refs.btnStopAR.disabled = false;
            
            refs.statusText.textContent = '📷 AR Active';
            if (refs.statusDot) refs.statusDot.style.background = '#4ade80';
            
            App.showToast('📷 AR Camera started. Scan QR codes on shapes.', 'info');
            
            // Start overlay render loop
            renderARLoop();
        } catch (err) {
            console.error(err);
            App.sound.error();
            App.showToast('❌ Camera access error: ' + err.message, 'error');
            refs.statusText.textContent = '⚠️ Camera error';
            if (refs.statusDot) refs.statusDot.style.background = '#ef4444';
            
            // Re-render the camera fallback if scanner failed
            stopARScanner();
        }
    }

    function stopARScanner() {
        if (animationFrameId) {
            cancelAnimationFrame(animationFrameId);
            animationFrameId = null;
        }

        if (html5QrCode && isScanning) {
            html5QrCode.stop().then(() => {
                isScanning = false;
                cleanupAR();
            }).catch(err => {
                console.error(err);
                isScanning = false;
                cleanupAR();
            });
        } else {
            isScanning = false;
            cleanupAR();
        }
    }

    function cleanupAR() {
        if (refs.btnStartAR) refs.btnStartAR.disabled = false;
        if (refs.btnStopAR) refs.btnStopAR.disabled = true;
        refs.statusText.textContent = 'Ready';
        if (refs.statusDot) refs.statusDot.style.background = '#94a3b8';
        
        // Re-inject camera fallback
        refs.arContainer.innerHTML = '';
        
        const fallback = document.createElement('div');
        fallback.className = 'camera-fallback';
        fallback.id = 'cameraFallback';
        fallback.innerHTML = `
            <span class="cam-icon">📷</span>
            <p>Tap <strong>"Start AR Camera"</strong> to begin scanning shape QR codes</p>
        `;
        refs.arContainer.appendChild(fallback);
        refs.cameraFallback = fallback;
        
        setupFileScanner();
    }

    function onScanSuccess(decodedText, decodedResult) {
        // Haptic feedback
        if (navigator.vibrate) navigator.vibrate(50);

        // Flash visual effect
        const flashEl = document.getElementById('scanFlash');
        if (flashEl) {
            flashEl.classList.add('active');
            setTimeout(() => flashEl.classList.remove('active'), 250);
        }

        refs.statusText.textContent = '✅ QR Detected';
        
        const parsed = App.shapes.parseQRCode(decodedText);
        if (!parsed) {
            App.sound.error();
            App.showToast('❌ Invalid QR code format', 'error');
            refs.statusText.textContent = '📷 AR Active';
            return;
        }

        const { type, params, id } = parsed;

        // Bounding box calculations for positioning AR graphics
        let bbox = null;
        if (decodedResult && decodedResult.result && decodedResult.result.boundingBox) {
            const bb = decodedResult.result.boundingBox;
            bbox = {
                x: bb.x || bb.xmin || 0,
                y: bb.y || bb.ymin || 0,
                width: bb.width || (bb.xmax - bb.xmin) || 120,
                height: bb.height || (bb.ymax - bb.ymin) || 120
            };
        } else if (decodedResult && decodedResult.result && decodedResult.result.cornerPoints) {
            const pts = decodedResult.result.cornerPoints;
            if (pts.length >= 4) {
                const xs = pts.map(p => p.x);
                const ys = pts.map(p => p.y);
                bbox = { 
                    x: Math.min(...xs), 
                    y: Math.min(...ys), 
                    width: Math.max(...xs) - Math.min(...xs), 
                    height: Math.max(...ys) - Math.min(...ys) 
                };
            }
        }

        // Default bounding box if none detected (fallback/mock)
        if (!bbox) {
            if (videoElement) {
                const vw = videoElement.videoWidth || 640;
                const vh = videoElement.videoHeight || 480;
                bbox = { x: vw / 2 - 60, y: vh / 2 - 60, width: 120, height: 120 };
            } else {
                bbox = { x: 100, y: 100, width: 120, height: 120 };
            }
        }

        const isNew = addShapeToAR(type, params, id, bbox);
        if (isNew) {
            App.sound.success();
            App.showToast(`✅ Added ${type} (Area: ${App.state.shapes.find(s=>s.id===id)?.area || '?'} u²)`, 'success');
        } else {
            App.sound.tick();
            App.showToast(`Updated ${type} position`, 'info');
        }

        refs.statusText.textContent = '✅ Scanned';
        setTimeout(() => {
            if (isScanning) refs.statusText.textContent = '📷 AR Active';
            else refs.statusText.textContent = 'Ready';
        }, 1500);
    }

    function onScanError() {
        // quiet fail to avoid flooding logs
    }

    function addShapeToAR(type, params, id, boundingBox) {
        const cx = boundingBox.x + boundingBox.width / 2;
        const cy = boundingBox.y + boundingBox.height / 2;
        const size = Math.max(boundingBox.width, boundingBox.height);

        let existing = App.state.arShapes.find(s => s.id === id);
        let isNew = false;
        
        if (existing) {
            existing.cx = cx;
            existing.cy = cy;
            existing.w = size;
            existing.h = size;
        } else {
            const shape = App.shapes.createShape(type, params, id);
            App.state.arShapes.push({ ...shape, cx, cy, w: size, h: size });
            
            // Push to workspace state if not already there
            if (!App.state.scannedIds.has(id)) {
                App.workspace.addShape(type, params, id);
                isNew = true;
            }
        }

        // Sync with UI
        App.workspace.render();
        renderAROverlay();
        return isNew;
    }

    function renderAROverlay() {
        const canvas = document.getElementById('ar-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const rect = refs.arContainer.getBoundingClientRect();
        
        canvas.width = rect.width;
        canvas.height = rect.height;
        ctx.clearRect(0, 0, rect.width, rect.height);

        if (App.state.arShapes.length === 0 || !videoElement) return;

        const vw = videoElement.videoWidth || 640;
        const vh = videoElement.videoHeight || 480;
        const scaleX = rect.width / vw;
        const scaleY = rect.height / vh;

        App.state.arShapes.forEach((s) => {
            const cx = s.cx * scaleX;
            const cy = s.cy * scaleY;
            const size = s.w * scaleX * 0.8;

            ctx.save();
            ctx.translate(cx, cy);

            // Shape glowing shadow
            ctx.shadowColor = s.color;
            ctx.shadowBlur = 24;

            // Draw shape path using math module scaling
            // To scale visual shapes appropriately for the camera bounding box, we use the local bounding box scale
            const fitScale = (size / 2) / s.scaleRadius; 
            App.shapes.drawShapePath(ctx, s.type, s.params, fitScale);

            // Fill gradient
            ctx.fillStyle = App.shapes.getGradientForShape(ctx, s.type, 0, 0, size);
            ctx.globalAlpha = 0.72;
            ctx.fill();

            // Outline stroke
            ctx.globalAlpha = 1.0;
            ctx.shadowBlur = 0;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.5;
            ctx.stroke();

            // Render value pill in center
            const labelText = `${s.area} u²`;
            ctx.font = 'bold 12px Inter, system-ui, sans-serif';
            const textW = ctx.measureText(labelText).width;
            const pillW = textW + 16;
            const pillH = 22;
            
            ctx.fillStyle = 'rgba(15, 10, 30, 0.76)';
            ctx.beginPath();
            ctx.roundRect(-pillW / 2, -pillH / 2, pillW, pillH, 6);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(labelText, 0, 0);

            ctx.restore();

            // Perimeter tag below shape
            ctx.save();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
            ctx.font = 'bold 11px Inter, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.fillText(`P = ${s.perimeter}`, cx, cy + size * 0.7 + 8);
            ctx.restore();
        });
    }

    function renderARLoop() {
        if (!isScanning) return;
        renderAROverlay();
        animationFrameId = requestAnimationFrame(renderARLoop);
    }

    function clearAROverlay() {
        if (App.state.arShapes.length === 0 && App.state.shapes.length === 0) {
            App.sound.tick();
            App.showToast('No shapes to clear', 'info');
            return;
        }
        App.sound.tick();
        App.state.clearAll();
        App.state.shapes = [];
        App.state.arShapes = [];
        App.state.scannedIds.clear();
        App.state.selectedId = null;
        App.state.save();

        App.workspace.render();
        renderAROverlay();
        App.showToast('🗑 All shapes cleared', 'info');
    }

    function addDemoAR() {
        App.sound.tick();
        const types = ['circle', 'rectangle', 'square', 'triangle', 'parallelogram', 'trapezoid', 'pentagon', 'hexagon', 'ellipse'];
        const type = types[Math.floor(Math.random() * types.length)];
        
        let params;
        switch (type) {
            case 'circle': params = [3 + Math.floor(Math.random() * 3)]; break;
            case 'rectangle': params = [5 + Math.floor(Math.random() * 3), 3 + Math.floor(Math.random() * 2)]; break;
            case 'square': params = [3 + Math.floor(Math.random() * 3)]; break;
            case 'triangle': params = [3, 4, 5]; break;
            case 'parallelogram': params = [5, 3, 3.5]; break;
            case 'trapezoid': params = [3, 5, 3]; break;
            case 'pentagon': params = [4]; break;
            case 'hexagon': params = [3.5]; break;
            case 'ellipse': params = [5, 3]; break;
        }

        const id = `demo-${type}-${Date.now().toString(36).slice(-4)}`;
        
        if (!isScanning) {
            // Add to workspace directly
            App.workspace.addShape(type, params, id);
            App.workspace.render();
            App.sound.success();
            App.showToast(`🎲 Demo ${type} added to workspace`, 'success');
            return;
        }

        const vw = videoElement ? videoElement.videoWidth || 640 : 640;
        const vh = videoElement ? videoElement.videoHeight || 480 : 480;
        const bbox = { 
            x: vw / 2 - 60 + (Math.random() - 0.5) * 80, 
            y: vh / 2 - 60 + (Math.random() - 0.5) * 80, 
            width: 120, 
            height: 120 
        };

        addShapeToAR(type, params, id, bbox);
    }

    // Expose public API
    App.scanner = {
        init: initScanner,
        start: startARScanner,
        stop: stopARScanner,
        clear: clearAROverlay,
        addDemo: addDemoAR,
        renderOverlay: renderAROverlay
    };
})();
