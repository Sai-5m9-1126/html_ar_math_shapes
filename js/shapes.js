(function() {
    'use strict';

    // Global namespace
    window.App = window.App || {};

    // ─── SHAPE CONFIGS & COLORS ───
    const shapeColors = {
        circle: { solid: '#3b82f6', grad: ['#3b82f6', '#60a5fa'] },
        rectangle: { solid: '#8b5cf6', grad: ['#8b5cf6', '#a78bfa'] },
        square: { solid: '#10b981', grad: ['#10b981', '#34d399'] },
        triangle: { solid: '#f59e0b', grad: ['#f59e0b', '#fbbf24'] },
        parallelogram: { solid: '#ec4899', grad: ['#ec4899', '#f472b6'] },
        trapezoid: { solid: '#06b6d4', grad: ['#06b6d4', '#67e8f9'] },
        pentagon: { solid: '#14b8a6', grad: ['#14b8a6', '#2dd4bf'] },
        hexagon: { solid: '#f97316', grad: ['#f97316', '#fb923c'] },
        ellipse: { solid: '#ef4444', grad: ['#ef4444', '#f87171'] }
    };

    const colorPalette = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ec4899', '#06b6d4', '#14b8a6', '#f97316', '#ef4444'];

    function getColorForShape(type, idx) {
        return (shapeColors[type] && shapeColors[type].solid) || colorPalette[idx % colorPalette.length];
    }

    function getGradientForShape(ctxRef, type, x, y, radiusVal) {
        const colors = shapeColors[type] ? shapeColors[type].grad : [colorPalette[0], colorPalette[1]];
        const grad = ctxRef.createLinearGradient(x - radiusVal, y - radiusVal, x + radiusVal, y + radiusVal);
        grad.addColorStop(0, colors[0]);
        grad.addColorStop(1, colors[1]);
        return grad;
    }

    // ─── SHAPE DRAWING ROUTES (Centered at 0,0) ───
    // drawShapePath populates the path on the 2D context using mathematical scale
    function drawShapePath(ctx, type, params, scale) {
        const p = params.map(Number);
        ctx.beginPath();
        switch (type) {
            case 'circle': {
                const r = (p[0] || 4) * scale;
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                break;
            }
            case 'rectangle': {
                const w = (p[0] || 6) * scale;
                const h = (p[1] || 4) * scale;
                ctx.rect(-w / 2, -h / 2, w, h);
                break;
            }
            case 'square': {
                const s = (p[0] || 4) * scale;
                ctx.rect(-s / 2, -s / 2, s, s);
                break;
            }
            case 'triangle': {
                const a = p[0] || 3, b = p[1] || 4, c = p[2] || 5;
                const aPx = a * scale, bPx = b * scale, cPx = c * scale;
                
                // Law of Cosines to find angle at A (left side of base b)
                const cosA = Math.max(-1, Math.min(1, (bPx*bPx + aPx*aPx - cPx*cPx) / (2 * aPx * bPx)));
                const sinA = Math.sqrt(1 - cosA * cosA);
                const hPx = aPx * sinA;
                const dPx = aPx * cosA;

                // Center coordinates relative to bounding box
                const xOffset = -bPx / 2;
                const yOffset = hPx / 2;

                ctx.moveTo(xOffset, yOffset); // Left bottom
                ctx.lineTo(xOffset + bPx, yOffset); // Right bottom
                ctx.lineTo(xOffset + dPx, yOffset - hPx); // Top vertex
                ctx.closePath();
                break;
            }
            case 'parallelogram': {
                const b = (p[0] || 5) * scale;
                const h = (p[1] || 3) * scale;
                const s = (p[2] || 3.5) * scale;
                
                // skew displacement
                const skew = s > h ? Math.sqrt(s * s - h * h) : 0;
                
                ctx.moveTo(-b / 2 - skew / 2, h / 2); // Bottom-left
                ctx.lineTo(b / 2 - skew / 2, h / 2);  // Bottom-right
                ctx.lineTo(b / 2 + skew / 2, -h / 2); // Top-right
                ctx.lineTo(-b / 2 + skew / 2, -h / 2); // Top-left
                ctx.closePath();
                break;
            }
            case 'trapezoid': {
                const a = (p[0] || 3) * scale; // Top base
                const b = (p[1] || 5) * scale; // Bottom base
                const h = (p[2] || 3) * scale; // Height

                ctx.moveTo(-b / 2, h / 2);  // Bottom-left
                ctx.lineTo(b / 2, h / 2);   // Bottom-right
                ctx.lineTo(a / 2, -h / 2);  // Top-right
                ctx.lineTo(-a / 2, -h / 2); // Top-left
                ctx.closePath();
                break;
            }
            case 'pentagon': {
                const s = (p[0] || 4) * scale;
                const R = s / (2 * Math.sin(Math.PI / 5)); // Circumradius
                for (let i = 0; i < 5; i++) {
                    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
                    const x = R * Math.cos(angle);
                    const y = R * Math.sin(angle);
                    if (i === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                ctx.closePath();
                break;
            }
            case 'hexagon': {
                const s = (p[0] || 3.5) * scale;
                const R = s;
                for (let i = 0; i < 6; i++) {
                    const angle = (i * Math.PI) / 3;
                    const x = R * Math.cos(angle);
                    const y = R * Math.sin(angle);
                    if (i === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                ctx.closePath();
                break;
            }
            case 'ellipse': {
                const a = (p[0] || 5) * scale;
                const b = (p[1] || 3) * scale;
                ctx.ellipse(0, 0, a, b, 0, 0, Math.PI * 2);
                break;
            }
        }
    }

    // Get approximate half bounding size for positioning/rotation
    function getShapeBoundingRadius(type, params) {
        const p = params.map(Number);
        switch (type) {
            case 'circle': return p[0] || 4;
            case 'rectangle': return Math.max(p[0] || 6, p[1] || 4) / 2;
            case 'square': return (p[0] || 4) / 2;
            case 'triangle': return Math.max(p[0]||3, p[1]||4, p[2]||5) / 2;
            case 'parallelogram': return ((p[0] || 5) + (p[2] > p[1] ? Math.sqrt(p[2]*p[2] - p[1]*p[1]) : 0)) / 2;
            case 'trapezoid': return Math.max(p[0] || 3, p[1] || 5) / 2;
            case 'pentagon': return (p[0] || 4) / (2 * Math.sin(Math.PI / 5));
            case 'hexagon': return p[0] || 3.5;
            case 'ellipse': return p[0] || 5;
            default: return 4;
        }
    }

    // ─── SHAPE MATHEMATICS FACTORY ───
    function createShape(type, params, id) {
        let area = 0, perimeter = 0, label = '';
        const p = params.map(Number);

        switch (type) {
            case 'circle': {
                const r = p[0] || 4;
                area = Math.PI * r * r;
                perimeter = 2 * Math.PI * r;
                label = `Circle r=${r}`;
                break;
            }
            case 'rectangle': {
                const w = p[0] || 6, h = p[1] || 4;
                area = w * h;
                perimeter = 2 * (w + h);
                label = `Rect ${w}×${h}`;
                break;
            }
            case 'square': {
                const s = p[0] || 4;
                area = s * s;
                perimeter = 4 * s;
                label = `Square ${s}×${s}`;
                break;
            }
            case 'triangle': {
                const a = p[0] || 3, b = p[1] || 4, c = p[2] || 5;
                const sp = (a + b + c) / 2;
                area = Math.sqrt(sp * (sp - a) * (sp - b) * (sp - c));
                perimeter = a + b + c;
                label = `Triangle ${a},${b},${c}`;
                break;
            }
            case 'parallelogram': {
                const b = p[0] || 5, h = p[1] || 3, s = p[2] || 3.5;
                area = b * h;
                perimeter = 2 * (b + s);
                label = `Parallelogram ${b}×${h}`;
                break;
            }
            case 'trapezoid': {
                const a = p[0] || 3, b = p[1] || 5, h = p[2] || 3;
                area = 0.5 * (a + b) * h;
                const slant = Math.sqrt(h * h + Math.pow((b - a) / 2, 2));
                perimeter = a + b + 2 * slant;
                label = `Trapezoid a=${a}, b=${b}`;
                break;
            }
            case 'pentagon': {
                const s = p[0] || 4;
                area = 0.25 * Math.sqrt(5 * (5 + 2 * Math.sqrt(5))) * s * s;
                perimeter = 5 * s;
                label = `Pentagon s=${s}`;
                break;
            }
            case 'hexagon': {
                const s = p[0] || 3.5;
                area = 1.5 * Math.sqrt(3) * s * s;
                perimeter = 6 * s;
                label = `Hexagon s=${s}`;
                break;
            }
            case 'ellipse': {
                const a = p[0] || 5, b = p[1] || 3;
                area = Math.PI * a * b;
                // Ramanujan second approximation for ellipse perimeter
                const hFactor = Math.pow(a - b, 2) / Math.pow(a + b, 2);
                perimeter = Math.PI * (a + b) * (1 + (3 * hFactor) / (10 + Math.sqrt(4 - 3 * hFactor)));
                label = `Ellipse ${a}×${b}`;
                break;
            }
            default:
                area = 0;
                perimeter = 0;
                label = 'Unknown';
        }

        return {
            id: id || `${type}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type,
            params: p,
            area: Math.round(area * 100) / 100,
            perimeter: Math.round(perimeter * 100) / 100,
            label,
            color: getColorForShape(type, App.state.shapes.length),
            scaleRadius: getShapeBoundingRadius(type, p)
        };
    }

    // ─── QR CODE PARSING ───
    function parseQRCode(text) {
        const parts = text.split(':');
        if (parts.length < 3) return null;
        if (parts[0] !== 'shape') return null;
        
        const type = parts[1];
        const validTypes = ['circle', 'rectangle', 'square', 'triangle', 'parallelogram', 'trapezoid', 'pentagon', 'hexagon', 'ellipse'];
        if (!validTypes.includes(type)) return null;

        const params = [];
        for (let i = 2; i < parts.length - 1; i++) {
            const v = parseFloat(parts[i]);
            if (isNaN(v) || v <= 0) return null;
            params.push(v);
        }

        const id = parts[parts.length - 1] || `${type}-${Date.now()}`;
        const req = {
            circle: 1,
            rectangle: 2,
            square: 1,
            triangle: 3,
            parallelogram: 3,
            trapezoid: 3,
            pentagon: 1,
            hexagon: 1,
            ellipse: 2
        };

        if (params.length !== req[type]) return null;
        return { type, params, id };
    }

    // Expose APIs
    App.shapes = {
        shapeColors,
        colorPalette,
        getColorForShape,
        getGradientForShape,
        drawShapePath,
        getShapeBoundingRadius,
        createShape,
        parseQRCode,
        scaleFactor: 12 // default scale factor pixels/unit
    };
})();
