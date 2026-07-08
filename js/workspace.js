(function() {
    'use strict';

    // Global namespace
    window.App = window.App || {};

    let canvas = null;
    let ctx = null;

    // Interaction state
    let isDragging = false;
    let dragTarget = null;
    let isResizing = false;
    let resizeHandle = null; // { shape, type }
    let dragStartX = 0, dragStartY = 0;
    let shapeStartX = 0, shapeStartY = 0;
    let shapeStartParams = [];

    // Alignment and Snapping state
    let activeSnapLines = []; // visual lines to draw: { x1, y1, x2, y2, type: 'h'|'v' }

    // DOM references cached on init
    let refs = {};

    function initWorkspace() {
        canvas = document.getElementById('workspace-canvas');
        if (!canvas) return;
        ctx = canvas.getContext('2d');

        refs = {
            totalArea: document.getElementById('totalArea'),
            totalPerimeter: document.getElementById('totalPerimeter'),
            shapeCount: document.getElementById('shapeCount'),
            modeDisplay: document.getElementById('modeDisplay'),
            btnModeTogether: document.getElementById('modeTogether'),
            btnModeApart: document.getElementById('modeApart'),
            btnClearWorkspace: document.getElementById('btnClearWorkspace'),
            btnAddDemoShapes: document.getElementById('btnAddDemoShapes'),
            modeLabel: document.getElementById('modeLabel'),
            scannedList: document.getElementById('scannedListContainer'),
            scannedCount: document.getElementById('scannedCount')
        };

        // Attach listeners
        canvas.addEventListener('mousedown', onPointerDown);
        window.addEventListener('mousemove', onPointerMove);
        window.addEventListener('mouseup', onPointerUp);
        
        canvas.addEventListener('touchstart', onPointerDown, { passive: false });
        window.addEventListener('touchmove', onPointerMove, { passive: false });
        window.addEventListener('touchend', onPointerUp, { passive: false });

        if (refs.btnModeTogether) {
            refs.btnModeTogether.addEventListener('click', () => {
                App.sound.tick();
                App.state.mode = 'together';
                App.showToast('🧩 Together mode – composite measurements active', 'info');
                renderWorkspace();
                updateMeasurements();
            });
        }

        if (refs.btnModeApart) {
            refs.btnModeApart.addEventListener('click', () => {
                App.sound.tick();
                App.state.mode = 'apart';
                App.showToast('📏 Far Apart mode – individual comparison active', 'info');
                renderWorkspace();
                updateMeasurements();
            });
        }

        if (refs.btnClearWorkspace) {
            refs.btnClearWorkspace.addEventListener('click', clearWorkspace);
        }

        if (refs.btnAddDemoShapes) {
            refs.btnAddDemoShapes.addEventListener('click', addDemoShapes);
        }

        // Handle window resizing
        window.addEventListener('resize', () => {
            renderWorkspace();
        });

        // Initial rendering
        setTimeout(() => {
            renderWorkspace();
            updateMeasurements();
        }, 100);
    }

    function addShapeToWorkspace(type, params, id) {
        if (App.state.scannedIds.has(id)) return false;

        const shape = App.shapes.createShape(type, params, id);
        
        // Random visual center in canvas
        const rect = canvas.getBoundingClientRect();
        const w = rect.width || 400;
        const h = rect.height || 300;
        const pad = 60;
        
        shape.x = pad + Math.random() * (w - pad * 2);
        shape.y = pad + Math.random() * (h - pad * 2);
        
        App.state.shapes.push(shape);
        App.state.scannedIds.add(id);
        App.state.save();
        
        renderScannedList();
        renderWorkspace();
        updateMeasurements();
        return true;
    }

    function removeShape(id) {
        App.sound.tick();
        App.state.shapes = App.state.shapes.filter(s => s.id !== id);
        App.state.arShapes = App.state.arShapes.filter(s => s.id !== id);
        App.state.scannedIds.delete(id);
        if (App.state.selectedId === id) App.state.selectedId = null;
        App.state.save();
        
        renderScannedList();
        App.scanner.renderOverlay();
        renderWorkspace();
        updateMeasurements();
        App.showToast('🗑 Shape removed', 'info');
    }

    function clearWorkspace() {
        if (App.state.shapes.length === 0) {
            App.sound.tick();
            App.showToast('Workspace is already empty', 'info');
            return;
        }
        App.sound.tick();
        App.state.clearAll();
        App.state.shapes = [];
        App.state.arShapes = [];
        App.state.scannedIds.clear();
        App.state.selectedId = null;
        App.state.save();

        renderScannedList();
        App.scanner.renderOverlay();
        renderWorkspace();
        updateMeasurements();
        App.showToast('🗑 Workspace cleared', 'info');
    }

    function addDemoShapes() {
        const demos = [
            { type: 'circle', params: [5], id: 'demo-circle-1' },
            { type: 'rectangle', params: [6, 4], id: 'demo-rect-1' },
            { type: 'square', params: [4], id: 'demo-square-1' },
            { type: 'triangle', params: [3, 4, 5], id: 'demo-tri-1' }
        ];

        let added = 0;
        demos.forEach(d => {
            if (!App.state.scannedIds.has(d.id)) {
                addShapeToWorkspace(d.type, d.params, d.id);
                added++;
            }
        });

        if (added > 0) {
            App.sound.success();
            App.showToast(`🎲 Added ${added} demo shapes`, 'success');
        } else {
            App.sound.tick();
            App.showToast('Demo shapes are already present', 'info');
        }
    }

    // Get Bounding Box of any shape in screen space coordinates (pixels)
    function getShapeBoundingBox(s) {
        const scale = App.shapes.scaleFactor;
        const p = s.params.map(Number);
        let sw = 40, sh = 40;

        switch (s.type) {
            case 'circle':
                sw = sh = p[0] * 2 * scale;
                break;
            case 'rectangle':
                sw = p[0] * scale;
                sh = p[1] * scale;
                break;
            case 'square':
                sw = sh = p[0] * scale;
                break;
            case 'triangle': {
                const a = p[0], b = p[1], c = p[2];
                const cosA = (b*b + a*a - c*c) / (2 * a * b);
                const sinA = Math.sqrt(1 - cosA * cosA);
                sw = b * scale;
                sh = a * sinA * scale;
                break;
            }
            case 'parallelogram': {
                const b = p[0], h = p[1], slant = p[2];
                const skew = slant > h ? Math.sqrt(slant * slant - h * h) : 0;
                sw = (b + skew) * scale;
                sh = h * scale;
                break;
            }
            case 'trapezoid':
                sw = Math.max(p[0], p[1]) * scale;
                sh = p[2] * scale;
                break;
            case 'pentagon': {
                const radius = p[0] / (2 * Math.sin(Math.PI / 5));
                sw = sh = radius * 2 * scale;
                break;
            }
            case 'hexagon':
                sw = sh = p[0] * 2 * scale;
                break;
            case 'ellipse':
                sw = p[0] * 2 * scale;
                sh = p[1] * 2 * scale;
                break;
        }

        return {
            left: s.x - sw / 2,
            right: s.x + sw / 2,
            top: s.y - sh / 2,
            bottom: s.y + sh / 2,
            width: sw,
            height: sh
        };
    }

    // ─── CANVAS DRAWING ───
    function renderWorkspace() {
        if (!canvas) return;
        const rect = canvas.parentElement.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        const w = rect.width || 400;
        const h = Math.min(w * 0.75, 420);

        canvas.width = w * dpr;
        canvas.height = h * dpr;
        canvas.style.width = w + 'px';
        canvas.style.height = h + 'px';
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, w, h);

        const isDark = document.body.classList.contains('dark-theme') || 
                       window.matchMedia('(prefers-color-scheme: dark)').matches;

        // Draw math graph grid lines
        ctx.strokeStyle = isDark ? 'rgba(139, 92, 246, 0.08)' : '#f1f5f9';
        ctx.lineWidth = 1;
        const gridSpacing = 24;
        for (let x = 0; x <= w; x += gridSpacing) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
        }
        for (let y = 0; y <= h; y += gridSpacing) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        }

        // Draw Table Surface label
        ctx.fillStyle = isDark ? 'rgba(139, 92, 246, 0.25)' : '#cbd5e1';
        ctx.font = 'bold 11px Inter, system-ui, sans-serif';
        ctx.fillText('🪑 Grid Surface', 16, 24);

        if (App.state.shapes.length === 0) {
            ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.6)' : '#94a3b8';
            ctx.font = '15px Inter, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('Scan shapes or tap "Demo Shapes"', w / 2, h / 2 - 8);
            ctx.font = '12px Inter, system-ui, sans-serif';
            ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.4)' : '#cbd5e1';
            ctx.fillText('Interactive 2D Workspace', w / 2, h / 2 + 16);
            ctx.textAlign = 'left';
            return;
        }

        // Calculate offset in together mode (center the aggregate shape cluster)
        let offsetX = 0, offsetY = 0;
        if (App.state.mode === 'together') {
            const cxC = w / 2, cyC = h / 2;
            let sx = 0, sy = 0;
            App.state.shapes.forEach(s => { sx += s.x; sy += s.y; });
            const avgX = sx / App.state.shapes.length;
            const avgY = sy / App.state.shapes.length;
            offsetX = cxC - avgX;
            offsetY = cyC - avgY;
        }

        // Draw Snapping Alignment guidelines if any
        activeSnapLines.forEach(line => {
            ctx.save();
            ctx.strokeStyle = '#8b5cf6';
            ctx.lineWidth = 1;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(line.x1, line.y1);
            ctx.lineTo(line.x2, line.y2);
            ctx.stroke();
            ctx.restore();
        });

        // Render shapes
        App.state.shapes.forEach((s) => {
            const drawX = s.x + (App.state.mode === 'together' ? offsetX : 0);
            const drawY = s.y + (App.state.mode === 'together' ? offsetY : 0);
            const isSelected = App.state.selectedId === s.id;
            
            drawShape(s, drawX, drawY, isSelected, isDark);
        });

        // Legend overlay top right
        let legendY = 16;
        ctx.font = 'bold 10px Inter, system-ui, sans-serif';
        App.state.shapes.forEach((s, idx) => {
            const lx = w - 150;
            const ly = legendY + idx * 18;
            ctx.fillStyle = s.color;
            ctx.beginPath();
            ctx.roundRect(lx, ly, 12, 12, 3);
            ctx.fill();
            
            ctx.fillStyle = isDark ? '#f1f5f9' : '#1e293b';
            ctx.fillText(`${s.label} (${s.area} u²)`, lx + 18, ly + 10);
        });
    }

    function drawShape(s, x, y, selected, isDark) {
        ctx.save();
        ctx.translate(x, y);

        // Apply shadows
        if (selected) {
            ctx.shadowColor = s.color;
            ctx.shadowBlur = 20;
        } else {
            ctx.shadowColor = 'rgba(0, 0, 0, 0.08)';
            ctx.shadowBlur = 10;
            ctx.shadowOffsetY = 3;
        }

        // Draw shape path using shapes helper
        const scale = App.shapes.scaleFactor;
        App.shapes.drawShapePath(ctx, s.type, s.params, scale);

        // Gradient fill
        const visualRad = s.scaleRadius * scale;
        ctx.fillStyle = App.shapes.getGradientForShape(ctx, s.type, 0, 0, visualRad);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;

        // Stroke border
        ctx.strokeStyle = selected ? '#ffffff' : (isDark ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.7)');
        ctx.lineWidth = selected ? 3.5 : 1.5;
        ctx.stroke();

        // Icon inside shape
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        const shapeIcon = s.type === 'circle' ? '◯' :
                          s.type === 'rectangle' ? '▭' :
                          s.type === 'square' ? '□' : 
                          s.type === 'triangle' ? '△' :
                          s.type === 'parallelogram' ? '▰' :
                          s.type === 'trapezoid' ? '⏢' :
                          s.type === 'pentagon' ? '⬠' :
                          s.type === 'hexagon' ? '⬡' : '椭';
        ctx.fillText(shapeIcon, 0, -4);

        // Area value inside shape
        ctx.font = 'bold 10px Inter, system-ui, sans-serif';
        ctx.textBaseline = 'top';
        ctx.fillText(s.area, 0, 6);

        ctx.restore();

        // Dimension labels drawn along edges
        drawDimensionLabels(s, x, y, isDark);

        // Draw resize handles if selected
        if (selected) {
            drawResizeHandles(s, x, y);
        }
    }

    // Helper to draw edge labels (e.g. dimensions)
    function drawDimensionLabels(s, x, y, isDark) {
        const scale = App.shapes.scaleFactor;
        const p = s.params.map(Number);
        ctx.save();
        ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
        ctx.font = '10px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        switch (s.type) {
            case 'circle':
                // Draw radius pointer line
                ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.2)';
                ctx.lineWidth = 1;
                ctx.setLineDash([2, 2]);
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x + p[0]*scale, y);
                ctx.stroke();
                // Draw text along line
                ctx.fillText(`r=${p[0]}`, x + p[0]*scale/2, y - 8);
                break;
            case 'rectangle': {
                const w = p[0] * scale;
                const h = p[1] * scale;
                ctx.fillText(p[0], x, y + h/2 + 10); // Length (Bottom edge)
                ctx.fillText(p[1], x + w/2 + 12, y); // Width (Right edge)
                break;
            }
            case 'square': {
                const side = p[0] * scale;
                ctx.fillText(p[0], x, y + side/2 + 10); // Bottom edge
                break;
            }
            case 'ellipse': {
                const a = p[0] * scale;
                const b = p[1] * scale;
                ctx.fillText(`a=${p[0]}`, x + a/2, y - 10);
                ctx.fillText(`b=${p[1]}`, x + 12, y + b/2);
                break;
            }
            // Add dimension overlays for other shapes as needed...
        }
        ctx.restore();
    }

    // Draw handles on the bounding box corners or specific resizing points
    function drawResizeHandles(s, x, y) {
        const bbox = getShapeBoundingBox(s);
        const handleSize = 8;
        
        ctx.save();
        ctx.fillStyle = '#8b5cf6';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;

        // Custom handles based on shape types
        if (s.type === 'circle') {
            const hx = x + s.params[0] * App.shapes.scaleFactor;
            ctx.beginPath();
            ctx.arc(hx, y, handleSize / 2, 0, Math.PI * 2);
            ctx.fill(); ctx.stroke();
        } else if (s.type === 'square') {
            // Diagonal handle bottom-right
            const hx = x + (s.params[0]/2) * App.shapes.scaleFactor;
            const hy = y + (s.params[0]/2) * App.shapes.scaleFactor;
            ctx.beginPath();
            ctx.arc(hx, hy, handleSize / 2, 0, Math.PI * 2);
            ctx.fill(); ctx.stroke();
        } else if (s.type === 'rectangle') {
            // Right edge handle (adjust length)
            const rx = x + (s.params[0]/2) * App.shapes.scaleFactor;
            ctx.beginPath();
            ctx.arc(rx, y, handleSize / 2, 0, Math.PI * 2);
            ctx.fill(); ctx.stroke();

            // Bottom edge handle (adjust width)
            const by = y + (s.params[1]/2) * App.shapes.scaleFactor;
            ctx.beginPath();
            ctx.arc(x, by, handleSize / 2, 0, Math.PI * 2);
            ctx.fill(); ctx.stroke();
        } else {
            // General uniform scale handle bottom-right corner
            ctx.beginPath();
            ctx.arc(bbox.right, bbox.bottom, handleSize / 2, 0, Math.PI * 2);
            ctx.fill(); ctx.stroke();
        }
        ctx.restore();
    }

    // ─── POINTER INTERACTION ───
    function getCanvasCoords(e) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        const dpr = window.devicePixelRatio || 1;
        return { 
            x: (clientX - rect.left) * scaleX / dpr, 
            y: (clientY - rect.top) * scaleY / dpr 
        };
    }

    // Detect if pointer is clicking a resize handle
    function checkResizeHandleClick(pos) {
        if (!App.state.selectedId) return null;
        const s = App.state.shapes.find(shape => shape.id === App.state.selectedId);
        if (!s) return null;

        const scale = App.shapes.scaleFactor;
        const handleThreshold = 10; // hit box radius

        if (s.type === 'circle') {
            const hx = s.x + s.params[0] * scale;
            const dist = Math.hypot(pos.x - hx, pos.y - s.y);
            if (dist < handleThreshold) return { shape: s, type: 'radius' };
        } else if (s.type === 'square') {
            const hx = s.x + (s.params[0] / 2) * scale;
            const hy = s.y + (s.params[0] / 2) * scale;
            const dist = Math.hypot(pos.x - hx, pos.y - hy);
            if (dist < handleThreshold) return { shape: s, type: 'side' };
        } else if (s.type === 'rectangle') {
            const rx = s.x + (s.params[0] / 2) * scale;
            const distR = Math.hypot(pos.x - rx, pos.y - s.y);
            if (distR < handleThreshold) return { shape: s, type: 'rect-width' }; // horizontal parameter (length)

            const by = s.y + (s.params[1] / 2) * scale;
            const distB = Math.hypot(pos.x - s.x, pos.y - by);
            if (distB < handleThreshold) return { shape: s, type: 'rect-height' }; // vertical parameter (width)
        } else {
            // General uniform scale handle
            const bbox = getShapeBoundingBox(s);
            const dist = Math.hypot(pos.x - bbox.right, pos.y - bbox.bottom);
            if (dist < handleThreshold) return { shape: s, type: 'uniform' };
        }

        return null;
    }

    // Find if a shape is clicked at coordinates
    function findShapeAt(pos) {
        // Search backwards (top-drawn shape first)
        const scale = App.shapes.scaleFactor;
        for (let i = App.state.shapes.length - 1; i >= 0; i--) {
            const s = App.state.shapes[i];
            const size = s.scaleRadius * scale;
            const dist = Math.hypot(pos.x - s.x, pos.y - s.y);
            if (dist < size) return s;
        }
        return null;
    }

    function onPointerDown(e) {
        // Prevent scrolling on touch screens
        if (e.cancelable) e.preventDefault();

        const pos = getCanvasCoords(e);
        App.initAudio();

        // 1. Check resize handle clicks
        const handle = checkResizeHandleClick(pos);
        if (handle) {
            isResizing = true;
            resizeHandle = handle;
            dragStartX = pos.x;
            dragStartY = pos.y;
            shapeStartParams = [...handle.shape.params];
            App.sound.tick();
            return;
        }

        // 2. Check shape clicks for drag selection
        const s = findShapeAt(pos);
        if (s) {
            isDragging = true;
            dragTarget = s;
            App.state.selectedId = s.id;
            shapeStartX = s.x;
            shapeStartY = s.y;
            dragStartX = pos.x;
            dragStartY = pos.y;
            
            App.sound.tick();
            renderWorkspace();
            updateMeasurements();
        } else {
            // Clicked empty workspace: deselect
            App.state.selectedId = null;
            renderWorkspace();
            updateMeasurements();
        }
    }

    function onPointerMove(e) {
        if (!isDragging && !isResizing) return;
        if (e.cancelable) e.preventDefault();
        
        const pos = getCanvasCoords(e);

        // Handle Resizing
        if (isResizing && resizeHandle) {
            const s = resizeHandle.shape;
            const dx = pos.x - dragStartX;
            const dy = pos.y - dragStartY;
            const scale = App.shapes.scaleFactor;
            
            let p = [...shapeStartParams];
            
            if (resizeHandle.type === 'radius') {
                const newR = Math.max(1, p[0] + dx / scale);
                p[0] = Math.round(newR * 2) / 2; // round to 0.5 units
            } else if (resizeHandle.type === 'side') {
                const newSide = Math.max(1, p[0] + (dx + dy) / (2 * scale));
                p[0] = Math.round(newSide * 2) / 2;
            } else if (resizeHandle.type === 'rect-width') {
                const newW = Math.max(1, p[0] + (dx * 2) / scale);
                p[0] = Math.round(newW * 2) / 2;
            } else if (resizeHandle.type === 'rect-height') {
                const newH = Math.max(1, p[1] + (dy * 2) / scale);
                p[1] = Math.round(newH * 2) / 2;
            } else if (resizeHandle.type === 'uniform') {
                const mult = Math.max(0.5, 1 + dx / 100);
                p = shapeStartParams.map(v => Math.round(v * mult * 2) / 2);
            }

            // Apply updated calculations
            const updated = App.shapes.createShape(s.type, p, s.id);
            s.params = updated.params;
            s.area = updated.area;
            s.perimeter = updated.perimeter;
            s.label = updated.label;
            s.scaleRadius = updated.scaleRadius;

            renderWorkspace();
            updateMeasurements();
            return;
        }

        // Handle Dragging with Edge Snapping
        if (isDragging && dragTarget) {
            const dx = pos.x - dragStartX;
            const dy = pos.y - dragStartY;
            
            let targetX = shapeStartX + dx;
            let targetY = shapeStartY + dy;

            // Bounds check
            const rect = canvas.getBoundingClientRect();
            const canvasW = rect.width;
            const canvasH = rect.height;
            targetX = Math.max(15, Math.min(canvasW - 15, targetX));
            targetY = Math.max(15, Math.min(canvasH - 15, targetY));

            // Edge Snapping Math
            activeSnapLines = [];
            
            const snapThreshold = 12; // pixels
            const currentBBox = {
                ...getShapeBoundingBox(dragTarget),
                x: targetX,
                y: targetY
            };
            // Adjust bounds based on new target coords
            const bboxW = currentBBox.width;
            const bboxH = currentBBox.height;
            currentBBox.left = targetX - bboxW / 2;
            currentBBox.right = targetX + bboxW / 2;
            currentBBox.top = targetY - bboxH / 2;
            currentBBox.bottom = targetY + bboxH / 2;

            App.state.shapes.forEach((other) => {
                if (other.id === dragTarget.id) return;
                
                const otherBBox = getShapeBoundingBox(other);

                // Horizontal snapping (Left/Right touch)
                // 1. Dragged right touches other left
                if (Math.abs(currentBBox.right - otherBBox.left) < snapThreshold) {
                    targetX = otherBBox.left - bboxW / 2;
                    activeSnapLines.push({ x1: otherBBox.left, y1: 0, x2: otherBBox.left, y2: canvasH });
                }
                // 2. Dragged left touches other right
                else if (Math.abs(currentBBox.left - otherBBox.right) < snapThreshold) {
                    targetX = otherBBox.right + bboxW / 2;
                    activeSnapLines.push({ x1: otherBBox.right, y1: 0, x2: otherBBox.right, y2: canvasH });
                }

                // Vertical snapping (Top/Bottom touch)
                // 1. Dragged bottom touches other top
                if (Math.abs(currentBBox.bottom - otherBBox.top) < snapThreshold) {
                    targetY = otherBBox.top - bboxH / 2;
                    activeSnapLines.push({ x1: 0, y1: otherBBox.top, x2: canvasW, y2: otherBBox.top });
                }
                // 2. Dragged top touches other bottom
                else if (Math.abs(currentBBox.top - otherBBox.bottom) < snapThreshold) {
                    targetY = otherBBox.bottom + bboxH / 2;
                    activeSnapLines.push({ x1: 0, y1: otherBBox.bottom, x2: canvasW, y2: otherBBox.bottom });
                }

                // Centered axis alignment guidelines
                if (Math.abs(targetX - other.x) < snapThreshold) {
                    targetX = other.x;
                    activeSnapLines.push({ x1: other.x, y1: 0, x2: other.x, y2: canvasH });
                }
                if (Math.abs(targetY - other.y) < snapThreshold) {
                    targetY = other.y;
                    activeSnapLines.push({ x1: 0, y1: other.y, x2: canvasW, y2: other.y });
                }
            });

            // Set final coordinates
            dragTarget.x = targetX;
            dragTarget.y = targetY;

            renderWorkspace();
            updateMeasurements();
        }
    }

    function onPointerUp() {
        if (isDragging) {
            isDragging = false;
            dragTarget = null;
            activeSnapLines = []; // wipe guides
            App.state.save();
            renderWorkspace();
        }
        if (isResizing) {
            isResizing = false;
            resizeHandle = null;
            App.state.save();
            renderWorkspace();
            updateMeasurements();
        }
    }

    // ─── COMPOSITE PERIMETER CALCULATION ───
    // Computes overlapping shared boundaries for snapped shapes
    function calculateSharedPerimeter() {
        const shapes = App.state.shapes;
        if (shapes.length < 2) return 0;
        
        let sharedLength = 0;
        const scale = App.shapes.scaleFactor;
        const touchTol = 1.5; // pixel tolerance for touching

        for (let i = 0; i < shapes.length; i++) {
            const a = shapes[i];
            const aBBox = getShapeBoundingBox(a);

            for (let j = i + 1; j < shapes.length; j++) {
                const b = shapes[j];
                const bBBox = getShapeBoundingBox(b);

                // Check vertical touching boundary (A left/right touches B right/left)
                const touchingHorizontally = Math.abs(aBBox.right - bBBox.left) < touchTol || 
                                             Math.abs(aBBox.left - bBBox.right) < touchTol;
                
                if (touchingHorizontally) {
                    const overlapY = Math.min(aBBox.bottom, bBBox.bottom) - Math.max(aBBox.top, bBBox.top);
                    if (overlapY > 0) {
                        sharedLength += (overlapY / scale);
                    }
                }

                // Check horizontal touching boundary (A top/bottom touches B bottom/top)
                const touchingVertically = Math.abs(aBBox.bottom - bBBox.top) < touchTol || 
                                           Math.abs(aBBox.top - bBBox.bottom) < touchTol;
                
                if (touchingVertically) {
                    const overlapX = Math.min(aBBox.right, bBBox.right) - Math.max(aBBox.left, bBBox.left);
                    if (overlapX > 0) {
                        sharedLength += (overlapX / scale);
                    }
                }
            }
        }
        return Math.round(sharedLength * 100) / 100;
    }

    function updateMeasurements() {
        if (!refs.totalArea) return;

        const shapes = App.state.shapes;
        const count = shapes.length;
        if (refs.shapeCount) refs.shapeCount.textContent = count;

        let totalArea = 0, totalPerimeter = 0;
        shapes.forEach(s => {
            totalArea += s.area;
            totalPerimeter += s.perimeter;
        });

        totalArea = Math.round(totalArea * 100) / 100;
        totalPerimeter = Math.round(totalPerimeter * 100) / 100;

        let finalPerimeterHTML = `${totalPerimeter} <small>u</small>`;

        // Apply shared boundary subtraction in Together mode
        if (App.state.mode === 'together' && count > 1) {
            const sharedEdge = calculateSharedPerimeter();
            if (sharedEdge > 0) {
                const finalP = Math.round((totalPerimeter - 2 * sharedEdge) * 100) / 100;
                finalPerimeterHTML = `${finalP} <small>u</small> <span class="math-sub" style="font-size:11px;display:block;color:var(--c-danger);">(${totalPerimeter} - 2×${sharedEdge} shared)</span>`;
            }
        }

        // Animate totals
        animateValue(refs.totalArea, totalArea, 'u²');
        refs.totalPerimeter.innerHTML = finalPerimeterHTML;

        // Sync visual labels in HTML
        if (refs.modeDisplay) {
            refs.modeDisplay.textContent = App.state.mode === 'together' ? 'Together' : 'Far Apart';
        }
        if (refs.modeLabel) {
            refs.modeLabel.textContent = App.state.mode === 'together' ? '🔵 Together Mode' : '🔴 Far Apart Mode';
        }
        if (refs.btnModeTogether) {
            refs.btnModeTogether.className = App.state.mode === 'together' ? 'active-mode' : '';
        }
        if (refs.btnModeApart) {
            refs.btnModeApart.className = App.state.mode === 'apart' ? 'active-mode' : '';
        }

        // Hook for dynamic activity/quiz tracking
        if (App.activities && App.activities.checkQuizChallenge) {
            App.activities.checkQuizChallenge(totalArea, totalPerimeter);
        }
    }

    function animateValue(el, newVal, suffix) {
        el.innerHTML = `${newVal} <small>${suffix}</small>`;
        el.style.transform = 'scale(1.08)';
        el.style.transition = 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)';
        setTimeout(() => { el.style.transform = 'scale(1)'; }, 200);
    }

    // Synced Scanned List renderer
    function renderScannedList() {
        if (!refs.scannedList) return;
        const items = App.state.shapes;
        if (refs.scannedCount) refs.scannedCount.textContent = items.length;

        if (items.length === 0) {
            refs.scannedList.innerHTML = `
                <div class="text-muted text-center" style="padding:12px 0;">
                    No shapes scanned yet.
                </div>`;
            return;
        }

        let html = '';
        items.forEach((s) => {
            html += `
                <div class="scanned-item" data-id="${s.id}">
                    <span>
                        <span style="display:inline-block;width:12px;height:12px;border-radius:4px;background:${s.color};margin-right:8px;"></span>
                        <strong>${s.label}</strong> 
                        <span class="badge">A=${s.area} u²</span>
                    </span>
                    <button class="remove-btn" data-id="${s.id}" title="Remove" aria-label="Remove ${s.label}">✕</button>
                </div>
            `;
        });
        refs.scannedList.innerHTML = html;
        
        // Bind removals
        refs.scannedList.querySelectorAll('.remove-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                removeShape(btn.dataset.id);
            });
        });

        // Highlights selected shape on clicked list item
        refs.scannedList.querySelectorAll('.scanned-item').forEach(item => {
            item.addEventListener('click', () => {
                App.state.selectedId = item.dataset.id;
                renderWorkspace();
                updateMeasurements();
            });
            if (item.dataset.id === App.state.selectedId) {
                item.style.background = 'rgba(139,92,246,0.06)';
            }
        });
    }

    // Expose workspace module
    App.workspace = {
        init: initWorkspace,
        addShape: addShapeToWorkspace,
        removeShape: removeShape,
        render: renderWorkspace,
        updateMeasurements: updateMeasurements,
        renderScannedList: renderScannedList
    };
})();
