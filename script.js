(() => {
    const SCALE = 3;
    const SIZE = 600;

    const canvas = document.getElementById('canvas');
    canvas.width = SIZE * SCALE;
    canvas.height = SIZE * SCALE;
    canvas.style.width = SIZE + 'px';
    canvas.style.height = SIZE + 'px';
    const ctx = canvas.getContext('2d');
    const canvasWrap = document.getElementById('canvasWrap');

    let tool = 'pen';
    let strokeColor = document.getElementById('strokeColor').value;
    let fillColor = document.getElementById('fillColor').value;
    let fillEnabled = false;
    let lineWidth = 4;
    let fontSize = 32;

    document.querySelectorAll('.tool-btn[data-tool]').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tool-btn[data-tool]').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            tool = btn.dataset.tool;
        });
    });

    document.getElementById('strokeColor').addEventListener('input', e => strokeColor = e.target.value);
    document.getElementById('fillColor').addEventListener('input', e => fillColor = e.target.value);
    document.getElementById('fillEnabled').addEventListener('change', e => fillEnabled = e.target.checked);
    document.getElementById('lineWidth').addEventListener('input', e => {
        lineWidth = Number(e.target.value);
        document.getElementById('lineWidthValue').textContent = lineWidth;
    });
    document.getElementById('fontSize').addEventListener('input', e => {
        fontSize = Number(e.target.value);
        document.getElementById('fontSizeValue').textContent = fontSize;
    });

    // ---------- Undo/redo ----------
    const undoStack = [];
    const redoStack = [];
    const MAX_HISTORY = 30;

    function snapshot() {
        return canvas.toDataURL();
    }

    function pushUndo() {
        undoStack.push(snapshot());
        if (undoStack.length > MAX_HISTORY) undoStack.shift();
        redoStack.length = 0;
    }

    function restore(dataUrl) {
        const img = new Image();
        img.onload = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0);
        };
        img.src = dataUrl;
    }

    document.getElementById('undoBtn').addEventListener('click', () => {
        if (!undoStack.length) return;
        redoStack.push(snapshot());
        restore(undoStack.pop());
    });

    document.getElementById('redoBtn').addEventListener('click', () => {
        if (!redoStack.length) return;
        undoStack.push(snapshot());
        restore(redoStack.pop());
    });

    document.getElementById('clearBtn').addEventListener('click', () => {
        pushUndo();
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    });

    // ---------- Drawing helpers ----------
    function pos(e) {
        const rect = canvas.getBoundingClientRect();
        return [(e.clientX - rect.left) * SCALE, (e.clientY - rect.top) * SCALE];
    }

    function drawArrowhead(x1, y1, x2, y2, size) {
        const angle = Math.atan2(y2 - y1, x2 - x1);
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - size * Math.cos(angle - Math.PI / 6), y2 - size * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(x2 - size * Math.cos(angle + Math.PI / 6), y2 - size * Math.sin(angle + Math.PI / 6));
        ctx.closePath();
        ctx.fillStyle = strokeColor;
        ctx.fill();
    }

    function drawShape(x0, y0, x1, y1) {
        const w = lineWidth * SCALE;
        ctx.lineWidth = w;
        ctx.strokeStyle = strokeColor;
        ctx.fillStyle = fillColor;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        if (tool === 'line') {
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.stroke();
        } else if (tool === 'arrow') {
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.stroke();
            drawArrowhead(x0, y0, x1, y1, Math.max(12, w * 2.5));
        } else if (tool === 'rect') {
            const rx = Math.min(x0, x1), ry = Math.min(y0, y1);
            const rw = Math.abs(x1 - x0), rh = Math.abs(y1 - y0);
            if (fillEnabled) ctx.fillRect(rx, ry, rw, rh);
            ctx.strokeRect(rx, ry, rw, rh);
        } else if (tool === 'ellipse') {
            const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
            const rx = Math.abs(x1 - x0) / 2, ry = Math.abs(y1 - y0) / 2;
            ctx.beginPath();
            ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
            if (fillEnabled) ctx.fill();
            ctx.stroke();
        }
    }

    // ---------- Pointer handling ----------
    let drawing = false;
    let startX, startY;
    let preSnapshot = null;

    canvas.addEventListener('pointerdown', e => {
        if (tool === 'text') {
            startTextInput(e);
            return;
        }
        drawing = true;
        canvas.setPointerCapture(e.pointerId);
        pushUndo();
        const [x, y] = pos(e);
        startX = x;
        startY = y;

        if (tool === 'pen' || tool === 'eraser') {
            ctx.lineWidth = lineWidth * SCALE;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.strokeStyle = strokeColor;
            ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + 0.01, y + 0.01);
            ctx.stroke();
        } else {
            preSnapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
        }
    });

    canvas.addEventListener('pointermove', e => {
        if (!drawing) return;
        const [x, y] = pos(e);

        if (tool === 'pen' || tool === 'eraser') {
            ctx.lineTo(x, y);
            ctx.stroke();
        } else {
            ctx.putImageData(preSnapshot, 0, 0);
            drawShape(startX, startY, x, y);
        }
    });

    function endStroke() {
        if (!drawing) return;
        drawing = false;
        if (tool === 'pen' || tool === 'eraser') {
            ctx.closePath();
            ctx.globalCompositeOperation = 'source-over';
        }
        preSnapshot = null;
    }

    canvas.addEventListener('pointerup', endStroke);
    canvas.addEventListener('pointercancel', endStroke);
    canvas.addEventListener('pointerleave', () => {
        if (drawing && (tool === 'pen' || tool === 'eraser')) endStroke();
    });

    // ---------- Text tool ----------
    function startTextInput(e) {
        const canvasRect = canvas.getBoundingClientRect();
        const cssX = e.clientX - canvasRect.left;
        const cssY = e.clientY - canvasRect.top;

        const textarea = document.createElement('textarea');
        textarea.className = 'text-input-overlay';
        textarea.style.left = (canvas.offsetLeft + cssX) + 'px';
        textarea.style.top = (canvas.offsetTop + cssY) + 'px';
        textarea.style.fontSize = fontSize + 'px';
        textarea.style.color = strokeColor;
        textarea.rows = 1;
        canvasWrap.appendChild(textarea);
        setTimeout(() => textarea.focus(), 0);

        function commit() {
            const text = textarea.value;
            textarea.remove();
            if (!text.trim()) return;
            pushUndo();
            ctx.fillStyle = strokeColor;
            ctx.font = `${fontSize * SCALE}px -apple-system, system-ui, "Segoe UI", sans-serif`;
            ctx.textBaseline = 'top';
            const lines = text.split('\n');
            const lineHeight = fontSize * SCALE * 1.2;
            lines.forEach((line, i) => {
                ctx.fillText(line, cssX * SCALE, cssY * SCALE + i * lineHeight);
            });
        }

        textarea.addEventListener('keydown', ev => {
            if (ev.key === 'Enter' && !ev.shiftKey) {
                ev.preventDefault();
                textarea.blur();
            } else if (ev.key === 'Escape') {
                textarea.value = '';
                textarea.blur();
            }
        });
        textarea.addEventListener('blur', commit);
    }

    // ---------- Export ----------
    document.getElementById('downloadBtn').addEventListener('click', () => {
        const w = canvas.width, h = canvas.height;
        const data = ctx.getImageData(0, 0, w, h).data;
        let minX = w, minY = h, maxX = -1, maxY = -1;
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const alpha = data[(y * w + x) * 4 + 3];
                if (alpha !== 0) {
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                }
            }
        }

        let cropX = 0, cropY = 0, cropW = w, cropH = h;
        if (maxX >= minX && maxY >= minY) {
            const pad = 8;
            cropX = Math.max(0, minX - pad);
            cropY = Math.max(0, minY - pad);
            cropW = Math.min(w, maxX + pad) - cropX;
            cropH = Math.min(h, maxY + pad) - cropY;
        }

        const out = document.createElement('canvas');
        out.width = cropW;
        out.height = cropH;
        out.getContext('2d').drawImage(canvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

        out.toBlob(blob => {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `element-${Date.now()}.png`;
            a.click();
            URL.revokeObjectURL(url);
        }, 'image/png');
    });
})();
