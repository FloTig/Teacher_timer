/* Percentage grid shared by dragging, resizing, sliders and keyboard controls. */
(function (global) {
    "use strict";
    const step = 5;
    const snap = value => Math.round(value / step) * step;
    const ceil = value => Math.ceil(value / step) * step;
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    function constrain(box, minimum = { width: 20, height: 20 }) {
        const width = clamp(snap(box.width), Math.min(100, ceil(minimum.width)), 100);
        const height = clamp(snap(box.height), Math.min(100, ceil(minimum.height)), 100);
        return {
            x: clamp(snap(box.x), 0, 100 - width),
            y: clamp(snap(box.y), 0, 100 - height),
            width, height,
        };
    }
    global.ATCLayoutCore = { step, snap, ceil, constrain };
})(globalThis);
