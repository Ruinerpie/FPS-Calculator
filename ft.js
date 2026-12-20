(() => {
    "use strict";

    const STORAGE_KEY = "ruinerpiefpscalc";
    const REF_FPS = [12, 24, 30, 45, 60, 90, 100, 120, 144, 165, 240];

    const $ = (id) => document.getElementById(id);

    function fmt(val, digits = 3) {
        if (!Number.isFinite(val)) return "-";
        return val.toLocaleString(undefined, {
            minimumFractionDigits: digits,
            maximumFractionDigits: digits
        });
    }

    function loadState() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return;
            const d = JSON.parse(raw);
            if (d.fps) $("inputFps").value = d.fps;
        } catch (err) {
            return;
        }
    }

    function saveState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({
                fps: $("inputFps").value
            }));
        } catch (err) {
            return;
        }
    }

    function highlightActiveRow(fps) {
        const rows = $("refTableBody").querySelectorAll("tr");
        rows.forEach((tr) => {
            tr.classList.toggle("active-row", Math.abs(Number(tr.dataset.fps) - fps) < 0.01);
        });
    }

    function renderRefTable() {
        const body = $("refTableBody");
        body.innerHTML = "";
        REF_FPS.forEach((fps) => {
            const ms = 1000 / fps;
            const low1 = fps * 0.7;
            const low1Ms = 1000 / low1;
            const low001 = fps * 0.45;
            const low001Ms = 1000 / low001;
            const tr = document.createElement("tr");
            tr.dataset.fps = String(fps);
            tr.innerHTML = `
                <td class="num">${fps}</td>
                <td class="num">${fmt(ms, 3)} ms</td>
                <td class="num">${fmt(low1, 1)} FPS (${fmt(low1Ms, 2)} ms)</td>
                <td class="num">${fmt(low001, 1)} FPS (${fmt(low001Ms, 2)} ms)</td>
            `;
            tr.addEventListener("click", () => {
                $("inputFps").value = String(fps);
                updateConverter("fps");
            });
            body.appendChild(tr);
        });
    }

    const measureCtx = document.createElement("canvas").getContext("2d");

    function fitInput(el) {
        const style = window.getComputedStyle(el);
        measureCtx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const text = String(el.value || "0");
        const w = Math.ceil(measureCtx.measureText(text).width) + Math.ceil(text.length * 1.1) + 2;
        el.style.width = `${w}px`;
    }

    function formatDuration(ms) {
        if (!Number.isFinite(ms) || ms <= 0) return { val: 0, unit: "ms", text: "-" };
        if (ms < 1000) return { val: ms, unit: "ms", text: `${fmt(ms, 3)} ms` };
        const sec = ms / 1000;
        if (sec < 60) return { val: sec, unit: "s", text: `${fmt(sec, 2)} s` };
        const min = sec / 60;
        if (min < 60) return { val: min, unit: "min", text: `${fmt(min, 2)} min` };
        const hr = min / 60;
        if (hr < 24) return { val: hr, unit: "hr", text: `${fmt(hr, 2)} hr` };
        const d = hr / 24;
        return { val: d, unit: "d", text: `${fmt(d, 2)} d` };
    }

    function updateConverter(source) {
        let fps = parseFloat($("inputFps").value);
        let ms = parseFloat($("inputMs").value);

        if (source === "ms") {
            if (!Number.isFinite(ms) || ms <= 0) return;
            fps = Number((1000 / ms).toFixed(1));
            $("inputFps").value = fps;
        } else {
            if (!Number.isFinite(fps) || fps <= 0) return;
            ms = 1000 / fps;
            $("inputMs").value = Number(ms.toFixed(3));
        }

        const dur = formatDuration(ms);
        const msField = $("inputMs").closest(".axis-field");
        const suffixEl = msField.querySelector(".axis-suffix");
        const unitEl = msField.querySelector(".axis-unit");

        if (source !== "ms") {
            $("inputMs").value = Number(dur.val.toFixed(dur.unit === "ms" ? 3 : 2));
            if (suffixEl) suffixEl.textContent = dur.unit;
        } else if (suffixEl) {
            suffixEl.textContent = "ms";
        }

        if (unitEl) {
            unitEl.textContent = "ms / frame";
        }

        fitInput($("inputFps"));
        fitInput($("inputMs"));

        $("summaryLine").textContent = `${fmt(fps, fps % 1 === 0 ? 0 : 1)} FPS = ${dur.text}`;
        highlightActiveRow(fps);
        saveState();
    }

    function copySummary() {
        const text = $("summaryLine").textContent;
        const btn = $("btnCopy");
        const done = () => {
            btn.textContent = "Copied";
            setTimeout(() => {
                btn.textContent = "Copy";
            }, 1200);
        };

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
        } else {
            fallbackCopy(text, done);
        }
    }

    function fallbackCopy(text, done) {
        const area = document.createElement("textarea");
        area.value = text;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.focus();
        area.select();
        try {
            document.execCommand("copy");
            done();
        } catch (err) {
            return;
        } finally {
            document.body.removeChild(area);
        }
    }

    function toggleAds() {
        const layout = document.querySelector(".page-layout");
        const btn = $("btnToggleAds");
        if (!layout || !btn) return;
        const hidden = layout.classList.toggle("ads-hidden");
        btn.textContent = hidden ? "Show" : "Hide";
    }

    function attachWheel(el, source, step, shiftStep) {
        const target = el.closest(".axis-row") || el;
        target.addEventListener("wheel", (e) => {
            e.preventDefault();
            const delta = e.deltaY < 0 ? 1 : -1;
            const inc = e.shiftKey ? shiftStep : step;
            const current = parseFloat(el.value) || 0;
            const next = Math.max(source === "ms" ? 0.01 : 1, Number((current + delta * inc).toFixed(3)));
            el.value = next;
            updateConverter(source);
        }, { passive: false });
    }

    function init() {
        loadState();
        renderRefTable();

        $("inputFps").addEventListener("input", () => updateConverter("fps"));
        $("inputMs").addEventListener("input", () => updateConverter("ms"));
        attachWheel($("inputFps"), "fps", 1, 10);
        attachWheel($("inputMs"), "ms", 0.1, 1);
        $("btnCopy").addEventListener("click", copySummary);
        $("btnToggleAds").addEventListener("click", toggleAds);
        updateConverter("fps");
        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(() => {
                fitInput($("inputFps"));
                fitInput($("inputMs"));
            });
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
