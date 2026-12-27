// components/BarcodePrintModal.jsx
// 50 x 25 mm direct thermal labels via the browser print dialog (no QZ Tray).
import { useState, useEffect, useRef, useMemo } from "react";
import JsBarcode from "jsbarcode";

const LABEL_W = 50; // mm
const LABEL_H = 25; // mm
const DOTS_PER_MM = 8; // 203 dpi printer. Use 11.81 for 300 dpi.
const PREVIEW_W = LABEL_W * (96 / 25.4);
const PREVIEW_H = LABEL_H * (96 / 25.4);
const PREVIEW_SCALE = 1.6;

const DEFAULT_FIELDS = {
    name: true,
    barcodeText: true,
    mrp: true,
    retail: true,
    wholesale: false,
    expiry: true
};

const DEFAULT_OPTIONS = {
    orientation: "landscape",   // "landscape" | "portrait"
    barcodeHeight: "medium",    // "small" | "medium" | "large"
    barcodeFormat: "CODE128",   // "CODE128" | "CODE39" | "EAN13"
    textSize: "normal",         // "small" | "normal" | "large"
    barcodePosition: "middle",  // "top" | "middle" | "bottom"
    showBorder: false
};

const FIELD_OPTIONS = [
    { key: "name", label: "Product name" },
    { key: "barcodeText", label: "Barcode number" },
    { key: "mrp", label: "MRP" },
    { key: "retail", label: "Retail rate" },
    { key: "wholesale", label: "Wholesale rate" },
    { key: "expiry", label: "Expiry date" }
];

const ORIENTATION_OPTIONS = [
    { value: "landscape", label: "Landscape (50 × 25)" },
    { value: "portrait", label: "Portrait (25 × 50)" }
];

const BARCODE_HEIGHT_OPTIONS = [
    { value: "small", label: "Small" },
    { value: "medium", label: "Medium" },
    { value: "large", label: "Large" }
];

const BARCODE_FORMAT_OPTIONS = [
    { value: "CODE128", label: "CODE128" },
    { value: "CODE39", label: "CODE39" },
    { value: "EAN13", label: "EAN13" }
];

const TEXT_SIZE_OPTIONS = [
    { value: "small", label: "Small" },
    { value: "normal", label: "Normal" },
    { value: "large", label: "Large" }
];

const BARCODE_POSITION_OPTIONS = [
    { value: "top", label: "Top" },
    { value: "middle", label: "Middle" },
    { value: "bottom", label: "Bottom" }
];

const escapeHtml = (v) =>
    String(v ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const safeFixed = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n.toFixed(2) : "0.00";
};

const formatExpiry = (v) => {
    if (!v) return null;
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString("en-GB");
};

const getDims = (orientation) =>
    orientation === "portrait"
        ? { w: LABEL_H, h: LABEL_W }
        : { w: LABEL_W, h: LABEL_H };

const getBarcodeHeightPx = (barcodeHeight, orientation) => {
    const { w, h } = getDims(orientation);
    const avail = orientation === "portrait" ? w : h;
    const map = { small: 0.35, medium: 0.5, large: 0.65 };
    return Math.max(8, Math.round(avail * (map[barcodeHeight] || 0.5)));
};

const getFontPt = (textSize) => {
    const map = { small: 6, normal: 7, large: 8.5 };
    return map[textSize] || 7;
};

// Every bar is a whole number of printer dots, so the scanner can read it.
const buildBarcodeSvg = (barcode, format, orientation, barcodeHeight) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const barHeight = getBarcodeHeightPx(barcodeHeight, orientation);
    JsBarcode(svg, String(barcode), {
        format,
        width: 1,
        height: barHeight,
        margin: 0,
        displayValue: false
    });

    const modules = parseFloat(svg.getAttribute("width"));
    const { w } = getDims(orientation);
    const availableDots = (w - 2) * DOTS_PER_MM;
    const dotsPerModule = Math.min(3, Math.floor(availableDots / (modules + 20)));
    if (dotsPerModule < 1) throw new Error("Barcode is too long for this label");

    svg.setAttribute("viewBox", `0 0 ${modules} ${barHeight}`);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("shape-rendering", "crispEdges");
    svg.removeAttribute("height");
    svg.removeAttribute("style");
    svg.setAttribute("width", `${(modules * dotsPerModule) / DOTS_PER_MM}mm`);

    return svg.outerHTML;
};

const buildLabelHtml = (item, fields, options) => {
    const prices = [];
    if (fields.mrp) prices.push(`MRP ₹${safeFixed(item.mrp)}`);
    if (fields.retail && item.retailRate) prices.push(`Our ₹${safeFixed(item.retailRate)}`);
    if (fields.wholesale && item.wholesaleRate) prices.push(`WS ₹${safeFixed(item.wholesaleRate)}`);
    const expiry = fields.expiry ? formatExpiry(item.expiryDate) : null;

    const barcodeHtml = `<div class="barcode">${buildBarcodeSvg(
        item.barcode,
        options.barcodeFormat,
        options.orientation,
        options.barcodeHeight
    )}</div>`;

    const textBlock = [
        fields.name ? `<div class="line name">${escapeHtml(item.productId?.name || "")}</div>` : "",
        fields.barcodeText ? `<div class="line">${escapeHtml(item.barcode)}</div>` : "",
        prices.length ? `<div class="line price">${prices.join(" &nbsp; ")}</div>` : "",
        expiry ? `<div class="line">Exp: ${expiry}</div>` : ""
    ].join("");

    let body;
    if (options.barcodePosition === "top") {
        body = `${barcodeHtml}${textBlock}`;
    } else if (options.barcodePosition === "bottom") {
        body = `${textBlock}${barcodeHtml}`;
    } else {
        // middle: name above, barcode, then rest below
        const nameHtml = fields.name
            ? `<div class="line name">${escapeHtml(item.productId?.name || "")}</div>`
            : "";
        const restBlock = [
            fields.barcodeText ? `<div class="line">${escapeHtml(item.barcode)}</div>` : "",
            prices.length ? `<div class="line price">${prices.join(" &nbsp; ")}</div>` : "",
            expiry ? `<div class="line">Exp: ${expiry}</div>` : ""
        ].join("");
        body = `${nameHtml}${barcodeHtml}${restBlock}`;
    }

    return `<div class="label${options.showBorder ? " border" : ""}">${body}</div>`;
};

const buildCss = (options) => {
    const { w, h } = getDims(options.orientation);
    const fontPt = getFontPt(options.textSize);
    const namePt = fontPt + 1;

    return `
    @page {
        size: ${w}mm ${h}mm;
        margin: 0;
    }
    html, body {
        margin: 0;
        padding: 0;
        width: ${w}mm;
        background: #fff;
    }
    body {
        font-family: Arial, Helvetica, sans-serif;
        color: #000;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
    }
    .label {
        width: ${w}mm;
        height: ${h - 0.2}mm;
        box-sizing: border-box;
        padding: 1mm;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        overflow: hidden;
        break-after: page;
        page-break-after: always;
    }
    .label.border { outline: 0.2mm solid #000; outline-offset: -0.2mm; }
    .label:last-child { break-after: auto; page-break-after: auto; }
    .line {
        flex: none;
        max-width: 100%;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        font-size: ${fontPt}pt;
        line-height: 1.15;
    }
    .name { font-size: ${namePt}pt; font-weight: 700; }
    .price { font-weight: 700; }
    .barcode {
        flex: 0 1 auto;
        min-height: 0;
        display: flex;
        justify-content: center;
        align-items: center;
        padding: 0.3mm 0;
    }
    .barcode svg { height: 100%; display: block; }
`;
};

const buildDocumentHtml = (item, copies, fields, options) => {
    const label = buildLabelHtml(item, fields, options);
    const css = buildCss(options);
    return `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${label.repeat(copies)}</body></html>`;
};

// Print the label HTML using the browser's native print dialog.
const printLabels = (html) =>
    new Promise((resolve, reject) => {
        const iframe = document.createElement("iframe");
        iframe.setAttribute("aria-hidden", "true");
        iframe.style.position = "fixed";
        iframe.style.right = "0";
        iframe.style.bottom = "0";
        iframe.style.width = "0";
        iframe.style.height = "0";
        iframe.style.border = "0";
        iframe.style.visibility = "hidden";

        let cleanedUp = false;
        const cleanup = () => {
            if (cleanedUp) return;
            cleanedUp = true;
            iframe.remove();
        };

        iframe.onload = () => {
            try {
                const win = iframe.contentWindow;
                if (!win) throw new Error("Print iframe is not available");

                const ready = win.document.readyState === "complete"
                    ? Promise.resolve()
                    : new Promise(r => win.addEventListener("load", r, { once: true }));

                Promise.resolve(ready).then(() => {
                    setTimeout(() => {
                        try {
                            win.focus();
                            win.print();
                        } catch (err) {
                            cleanup();
                            reject(err);
                            return;
                        }
                        const done = () => cleanup();
                        win.addEventListener("afterprint", done, { once: true });
                        setTimeout(done, 60000);
                        resolve();
                    }, 50);
                });
            } catch (err) {
                cleanup();
                reject(err);
            }
        };

        iframe.onerror = () => {
            cleanup();
            reject(new Error("Could not load the print document"));
        };

        iframe.srcdoc = html;
        document.body.appendChild(iframe);
    });

const loadFields = () => {
    try {
        return { ...DEFAULT_FIELDS, ...JSON.parse(localStorage.getItem("labelFields") || "{}") };
    } catch {
        return DEFAULT_FIELDS;
    }
};

const loadOptions = () => {
    try {
        return { ...DEFAULT_OPTIONS, ...JSON.parse(localStorage.getItem("labelOptions") || "{}") };
    } catch {
        return DEFAULT_OPTIONS;
    }
};

const Select = ({ label, value, onChange, options }) => (
    <label className="block text-sm text-gray-700">
        <span className="block text-xs font-medium text-gray-500 mb-0.5">{label}</span>
        <select
            value={value}
            onChange={e => onChange(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm text-gray-900 bg-white focus:ring-2 focus:ring-blue-400 outline-none"
        >
            {options.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
            ))}
        </select>
    </label>
);

const BarcodePrintModal = ({ item, onClose, onError }) => {
    const [count, setCount] = useState("1");
    const [fields, setFields] = useState(loadFields);
    const [options, setOptions] = useState(loadOptions);
    const [printing, setPrinting] = useState(false);
    const modalRef = useRef(null);
    const countInputRef = useRef(null);
    const printedRef = useRef(false);

    const preview = useMemo(() => {
        try {
            return { html: buildDocumentHtml(item, 1, fields, options), error: "" };
        } catch (error) {
            return { html: "", error: error.message || "This barcode could not be drawn" };
        }
    }, [item, fields, options]);

    useEffect(() => {
        countInputRef.current?.focus();
        countInputRef.current?.select();
    }, []);

    const setOption = (key, value) =>
        setOptions(prev => ({ ...prev, [key]: value }));

    const handleKeyDown = (e) => {
        e.stopPropagation();
        if (e.key === "Escape") return onClose();
        if (e.key !== "Tab") return;
        const list = Array.from(modalRef.current.querySelectorAll("button, input, select")).filter(el => !el.disabled);
        const first = list[0];
        const last = list[list.length - 1];
        if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
        }
    };

    const handlePrint = async (e) => {
        e.preventDefault();
        if (printedRef.current || printing) return;

        const copies = Number(count);
        if (!Number.isInteger(copies) || copies < 1 || copies > 500) {
            onError("Enter a whole number from 1 to 500");
            countInputRef.current?.focus();
            return;
        }

        try {
            const html = buildDocumentHtml(item, copies, fields, options);
            localStorage.setItem("labelFields", JSON.stringify(fields));
            localStorage.setItem("labelOptions", JSON.stringify(options));
            printedRef.current = true;
            setPrinting(true);
            await printLabels(html);
            setPrinting(false);
            onClose();
        } catch (error) {
            console.error("Error printing labels:", error);
            printedRef.current = false;
            setPrinting(false);
            onError(error.message || "This barcode could not be printed");
        }
    };

    const dims = getDims(options.orientation);
    const previewW = dims.w * (96 / 25.4);
    const previewH = dims.h * (96 / 25.4);

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="print-label-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
            onKeyDown={handleKeyDown}
        >
            <form
                ref={modalRef}
                onSubmit={handlePrint}
                className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 p-6 space-y-4 max-h-[90vh] overflow-y-auto"
            >
                <div>
                    <h3 id="print-label-title" className="text-lg font-bold text-gray-900">🖨️ Print barcode labels</h3>
                    <p className="text-sm text-gray-500 break-all">{item.productId?.name} ({item.barcode})</p>
                </div>

                <div className="flex justify-center bg-gray-50 border border-gray-200 rounded-xl p-3 overflow-auto">
                    {preview.error ? (
                        <p className="text-sm text-red-600">{preview.error}</p>
                    ) : (
                        <div style={{ width: previewW * PREVIEW_SCALE, height: previewH * PREVIEW_SCALE, flexShrink: 0 }}>
                            <iframe
                                title="Label preview"
                                scrolling="no"
                                tabIndex={-1}
                                srcDoc={preview.html}
                                style={{
                                    width: previewW,
                                    height: previewH,
                                    border: 0,
                                    background: "#fff",
                                    transform: `scale(${PREVIEW_SCALE})`,
                                    transformOrigin: "top left"
                                }}
                            />
                        </div>
                    )}
                </div>

                <fieldset className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-3">
                    <legend className="text-xs font-semibold text-gray-500 px-1">Print options</legend>
                    <div className="grid grid-cols-2 gap-3">
                        <Select label="Orientation" value={options.orientation} onChange={v => setOption("orientation", v)} options={ORIENTATION_OPTIONS} />
                        <Select label="Barcode format" value={options.barcodeFormat} onChange={v => setOption("barcodeFormat", v)} options={BARCODE_FORMAT_OPTIONS} />
                        <Select label="Barcode height" value={options.barcodeHeight} onChange={v => setOption("barcodeHeight", v)} options={BARCODE_HEIGHT_OPTIONS} />
                        <Select label="Text size" value={options.textSize} onChange={v => setOption("textSize", v)} options={TEXT_SIZE_OPTIONS} />
                        <Select label="Barcode position" value={options.barcodePosition} onChange={v => setOption("barcodePosition", v)} options={BARCODE_POSITION_OPTIONS} />
                        <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer select-none self-end">
                            <input
                                type="checkbox"
                                checked={!!options.showBorder}
                                onChange={() => setOption("showBorder", !options.showBorder)}
                                className="w-4 h-4"
                            />
                            Show label border
                        </label>
                    </div>
                </fieldset>

                <fieldset className="grid grid-cols-2 gap-x-4 gap-y-1.5 bg-gray-50 border border-gray-200 rounded-xl p-3">
                    <legend className="text-xs font-semibold text-gray-500 px-1">Fields to print</legend>
                    {FIELD_OPTIONS.map(opt => (
                        <label key={opt.key} className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={!!fields[opt.key]}
                                onChange={() => setFields(prev => ({ ...prev, [opt.key]: !prev[opt.key] }))}
                                className="w-4 h-4"
                            />
                            {opt.label}
                        </label>
                    ))}
                </fieldset>

                <label className="block text-sm font-medium text-gray-700">
                    Number of labels ({dims.w} × {dims.h} mm, {options.orientation})
                    <input
                        ref={countInputRef}
                        type="number"
                        min="1"
                        max="500"
                        inputMode="numeric"
                        value={count}
                        onFocus={e => e.target.select()}
                        onChange={e => setCount(e.target.value)}
                        className="mt-1 w-full border border-gray-300 rounded-xl px-4 py-2.5 text-gray-900 focus:ring-2 focus:ring-blue-400 outline-none"
                    />
                </label>

                <div className="flex justify-end gap-3 pt-1">
                    <button type="button" onClick={onClose} className="px-5 py-2 rounded-xl border border-gray-300 text-gray-600 text-sm hover:bg-gray-50">
                        Cancel
                    </button>
                    <button type="submit" disabled={!!preview.error || printing} className="px-5 py-2 rounded-xl text-white text-sm font-semibold bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400">
                        {printing ? "Printing..." : "Print"}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default BarcodePrintModal;                                                          mm  