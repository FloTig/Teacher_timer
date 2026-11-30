// Small DOM/audio adapter to exercise controller events, not a rendering test.
let clock = 0;
Date.now = () => clock;
function node(id) {
    return {
        id, dataset: {}, value: id === "minutes" ? 15 : 0, textContent: "", inert: false,
        disabled: false, attributes: {}, listeners: {},
        classList: { values: new Set(), add(n) { this.values.add(n); }, remove(n) { this.values.delete(n); } },
        addEventListener(type, callback, capture) { (this.listeners[type] ||= []).push({ callback, capture }); },
        setAttribute(name, value) { this.attributes[name] = value; },
        removeAttribute(name) { delete this.attributes[name]; },
        contains(target) { return this === target || target?.group === this.id; },
        closest(selector) { return selector === "button" && this.isButton ? this : null; },
        blur() { document.activeElement = null; },
    };
}
const ids = ["timer-app", "minutes", "seconds", "timer-digits", "start-pause", "reset", "sound", "notice", "topbar", "controls", "help", ...[1,3,5,10,15].map(n => `preset-${n}`)];
const nodes = Object.fromEntries(ids.map(id => [id, node(id)]));
const chrome = [nodes.topbar, nodes.controls, nodes.help];
nodes["timer-app"].querySelectorAll = () => chrome;
for (const id of ["start-pause", "reset", "sound", ...[1,3,5,10,15].map(n => `preset-${n}`)]) {
    nodes[id].isButton = true;
    nodes[id].group = "controls";
}
let tick, oscillators = 0;
const document = Object.assign(node("document"), {
    getElementById: id => nodes[id], activeElement: null, fullscreenElement: null,
});
const window = {
    dash_clientside: { set_props: (id, props) => Object.assign(nodes[id], props) },
    addEventListener() {}, setInterval: fn => { tick = fn; },
    AudioContext: class {
        constructor() { this.state = "running"; this.currentTime = 0; }
        createOscillator() { oscillators++; return {frequency: {}, connect() {}, start() {}, stop() {}, disconnect() {}}; }
        createGain() { return {gain: {setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}}, connect() {}, disconnect() {}}; }
    },
    ATCTimerCore,
};
function fire(target, type, details = {}) {
    const event = { target, key: "", stopped: false, prevented: false,
        preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; },
        stopImmediatePropagation() { this.stopped = true; }, ...details };
    const root = nodes["timer-app"];
    const run = (n, capture) => {
        for (const handler of n.listeners[type] || []) {
            if (!!handler.capture === capture && !event.stopped) handler.callback(event);
        }
    };
    if (target === document) { run(document, true); run(document, false); return event; }
    run(root, true);
    if (target !== root) run(target, false);
    run(root, false);
    return event;
}

nodes["timer-app"].requestFullscreen = () => { document.fullscreenElement = nodes["timer-app"]; };
document.exitFullscreen = () => { document.fullscreenElement = null; };
