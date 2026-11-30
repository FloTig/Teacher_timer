/* Component definitions own their content; the board owns selection and geometry.
   Register future types with ATCComponents.register(type, definition) before mount. */
(function () {
    "use strict";
    const types = new Map();
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    const element = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    };
    const button = (label, className, action) => {
        const node = element("button", className, label);
        node.type = "button";
        node.addEventListener("click", action);
        return node;
    };
    function register(type, definition) { types.set(type, definition); }
    register("timer", {
        label: "Timer", singleton: true, removable: false,
        initial: { x: 5, y: 15, width: 90, height: 55 },
        create: () => document.getElementById("timer-component"),
    });
    register("controls", {
        label: "Tijdinstelling", singleton: true, removable: false,
        initial(board) {
            const width = Math.min(94, 560 / board.clientWidth * 100);
            const pixels = width * board.clientWidth / 100 < 440 ? 210 : 160;
            const height = Math.min(40, pixels / board.clientHeight * 100);
            return { x: (100 - width) / 2, y: 100 - height, width, height };
        },
        minimum(box, board) {
            return {
                width: Math.min(100, 280 / board.clientWidth * 100),
                height: Math.min(100, (box.width * board.clientWidth / 100 < 440 ? 210 : 160) / board.clientHeight * 100),
            };
        },
        create: () => document.getElementById("time-controls"),
    });
    register("text", {
        label: "Tekstblok", addLabel: "+ Tekstblok toevoegen", removable: true,
        initial: { x: 5, y: 10, width: 46, height: 80 },
        data: () => ({ title: "Opdracht", text: "Beschrijf hier de opdracht voor de klas." }),
        fields: [
            { key: "title", label: "Titel", tag: "input" },
            { key: "text", label: "Opdrachttekst", tag: "textarea" },
        ],
        create() {
            const node = element("article", "board-component component-text");
            const content = element("div", "text-content");
            content.append(element("h2"), element("p"));
            node.append(content);
            return node;
        },
        update(node, data) {
            node.querySelector("h2").textContent = data.title;
            node.querySelector("p").textContent = data.text;
        },
    });
    function mount() {
        const root = document.getElementById("timer-app");
        if (root.dataset.componentsMounted) return;
        root.dataset.componentsMounted = "true";
        const board = document.getElementById("component-board");
        const panel = document.getElementById("components-panel");
        const toggle = document.getElementById("components-toggle");
        const list = document.getElementById("component-list");
        const inspector = document.getElementById("component-inspector");
        const items = new Map();
        const grid = window.ATCLayoutCore;
        board.style.setProperty("--grid-step", `${grid.step}%`);
        let selected = null, nextId = 0, editing = false;
        let geometryFields = [];
        const minimum = (item, box = item.box) => item.definition.minimum
            ? item.definition.minimum(box, board) : { width: 20, height: 20 };

        function fitBoard() {
            let scale = 1, left = 0, top = 0;
            if (editing) {
                const narrow = root.clientWidth <= 700;
                const availableWidth = root.clientWidth - (narrow ? 24 : panel.offsetWidth + 48);
                const availableHeight = root.clientHeight - (narrow ? panel.offsetHeight + 32 : 48);
                scale = Math.max(.1, Math.min(availableWidth / root.clientWidth, availableHeight / root.clientHeight, 1));
                left = narrow ? (root.clientWidth - root.clientWidth * scale) / 2 : 24;
                top = narrow ? 12 : (root.clientHeight - root.clientHeight * scale) / 2;
            }
            board.style.transform = `translate(${left}px, ${top}px) scale(${scale})`;
        }

        function paint(item) {
            const { node, box, definition, data } = item;
            node.style.left = `${box.x}%`;
            node.style.top = `${box.y}%`;
            node.style.width = `${box.width}%`;
            node.style.height = `${box.height}%`;
            if (definition.update) definition.update(node, data);
        }
        function geometry(item, values) {
            const candidate = { ...item.box, ...values };
            candidate.width = grid.snap(candidate.width);
            const limits = minimum(item, candidate);
            const box = item.box = grid.constrain(candidate, limits);
            paint(item);
            if (item === selected) geometryFields.forEach(({ key, input, output }) => {
                input.min = grid.ceil(limits[key] || 0);
                input.value = box[key];
                output.textContent = `${Math.round(box[key])}%`;
            });
        }
        function setEditing(value) {
            editing = value;
            root.dataset.editing = String(value);
            panel.hidden = !value;
            toggle.setAttribute("aria-expanded", String(value));
            fitBoard();
            items.forEach(item => { item.handle.hidden = !value; item.resize.hidden = !value; });
            if (value) {
                select(selected || items.values().next().value);
                document.getElementById("components-close").focus();
            } else toggle.focus();
        }
        function renderList() {
            list.replaceChildren();
            items.forEach(item => {
                const entry = button(item.data.title || item.data.filename || item.definition.label, "component-list-item", () => select(item));
                entry.setAttribute("aria-pressed", String(selected === item));
                list.append(entry);
            });
        }
        function select(item) {
            selected = item;
            items.forEach(other => other.node.classList.toggle("selected", other === item));
            renderList();
            inspector.replaceChildren(element("h3", "", item.definition.label + " aanpassen"));
            geometryFields = [];
            if (item.definition.renderInspector) item.definition.renderInspector(item, inspector, () => {
                if (!items.has(item.id)) return;
                paint(item);
                renderList();
            });
            (item.definition.fields || []).forEach(field => {
                const label = element("label", "inspector-field", field.label);
                const input = element(field.tag);
                input.value = item.data[field.key];
                if (field.tag === "textarea") input.rows = 5;
                else input.type = "text";
                input.addEventListener("input", () => {
                    item.data[field.key] = input.value;
                    paint(item);
                    if (field.key === "title") renderList();
                });
                label.append(input);
                inspector.append(label);
            });
            const controls = element("div", "geometry-controls");
            [["width", "Breedte"], ["height", "Hoogte"], ["x", "Horizontale positie"], ["y", "Verticale positie"]].forEach(([key, title]) => {
                const label = element("label", "inspector-field");
                const heading = element("span", "range-heading", title);
                const output = element("output", "", `${Math.round(item.box[key])}%`);
                const input = element("input");
                input.type = "range";
                input.min = grid.ceil(minimum(item)[key] || 0);
                input.max = 100;
                input.step = grid.step;
                input.value = item.box[key];
                input.setAttribute("aria-label", title);
                input.addEventListener("input", () => geometry(item, { [key]: Number(input.value) }));
                heading.append(output);
                label.append(heading, input);
                geometryFields.push({ key, input, output });
                controls.append(label);
            });
            inspector.append(controls);
            if (item.definition.removable) inspector.append(button(`${item.definition.label} verwijderen`, "button remove-component", () => {
                if (item.definition.dispose) item.definition.dispose(item);
                item.node.remove();
                items.delete(item.id);
                select(items.values().next().value);
            }));
        }
        function enableGesture(item, handle, resize) {
            handle.addEventListener("pointerdown", event => {
                if (!editing || event.button !== 0 || event.defaultPrevented) return;
                event.preventDefault();
                select(item);
                const bounds = board.getBoundingClientRect();
                const start = { ...item.box }, x = event.clientX, y = event.clientY;
                handle.setPointerCapture(event.pointerId);
                const move = next => {
                    const dx = (next.clientX - x) / bounds.width * 100;
                    const dy = (next.clientY - y) / bounds.height * 100;
                    const limits = minimum(item);
                    geometry(item, resize
                        ? { width: clamp(start.width + dx, limits.width, 100 - start.x), height: clamp(start.height + dy, limits.height, 100 - start.y) }
                        : { x: start.x + dx, y: start.y + dy });
                };
                const finish = () => {
                    handle.removeEventListener("pointermove", move);
                    handle.removeEventListener("pointerup", finish);
                    handle.removeEventListener("pointercancel", finish);
                    handle.removeEventListener("lostpointercapture", finish);
                };
                handle.addEventListener("pointermove", move);
                handle.addEventListener("pointerup", finish);
                handle.addEventListener("pointercancel", finish);
                handle.addEventListener("lostpointercapture", finish);
            });
            handle.addEventListener("keydown", event => {
                const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
                if (!delta) return;
                event.preventDefault();
                if (selected !== item) select(item);
                const step = grid.step * (event.shiftKey ? 2 : 1);
                geometry(item, resize
                    ? { width: item.box.width + delta[0] * step, height: item.box.height + delta[1] * step }
                    : { x: item.box.x + delta[0] * step, y: item.box.y + delta[1] * step });
            });
        }
        function add(type) {
            const definition = types.get(type);
            if (definition.singleton && [...items.values()].some(item => item.type === type)) return;
            const node = definition.create();
            const initial = typeof definition.initial === "function" ? definition.initial(board) : definition.initial;
            const item = { id: `component-${++nextId}`, type, definition, node, box: { ...initial }, data: definition.data ? definition.data() : {} };
            node.dataset.componentId = item.id;
            const handle = button(`⠿ ${definition.label}`, "component-handle", () => select(item));
            handle.setAttribute("aria-label", `${definition.label} verplaatsen met de pijltjestoetsen`);
            const resize = button("↘", "component-resize", () => select(item));
            resize.setAttribute("aria-label", `${definition.label} formaat aanpassen met de pijltjestoetsen`);
            item.handle = handle; item.resize = resize;
            handle.hidden = resize.hidden = !editing;
            node.append(handle, resize);
            if (!node.parentElement) board.append(node);
            items.set(item.id, item);
            node.addEventListener("click", event => {
                if (editing && selected !== item && !event.target.closest("button, input")) select(item);
            });
            enableGesture(item, handle, false);
            enableGesture(item, resize, true);
            geometry(item, {});
            if (!definition.singleton && [...items.values()].filter(other => !other.definition.singleton).length === 1) {
                const timer = [...items.values()].find(other => other.type === "timer");
                if (timer) {
                    if (board.clientWidth < 600) {
                        geometry(timer, { x: 5, y: 20, width: 90, height: 20 });
                        geometry(item, { x: 5, y: 40, width: 90, height: 30 });
                    } else {
                        geometry(timer, { x: 50, y: 20, width: 45, height: 45 });
                        geometry(item, { x: 5, y: 20, width: 45, height: 45 });
                    }
                }
            } else if (!definition.singleton) {
                geometry(item, { x: 5 + (items.size % 5) * 3, y: 5 + (items.size % 5) * 3 });
            }
            select(item);
            return item;
        }
        const catalog = document.getElementById("component-catalog");
        types.forEach((definition, type) => {
            if (definition.addLabel) catalog.append(button(definition.addLabel, "button primary add-component", () => {
                add(type);
                inspector.querySelector("[data-component-autofocus], textarea, input[type='text']")?.focus();
            }));
        });
        add("timer");
        add("controls");
        select(items.values().next().value);
        const observer = new ResizeObserver(() => {
            fitBoard();
            items.forEach(item => geometry(item, {}));
        });
        observer.observe(root);
        observer.observe(panel);
        toggle.addEventListener("click", () => setEditing(!editing));
        document.getElementById("components-close").addEventListener("click", () => setEditing(false));
        document.addEventListener("keydown", event => {
            if (event.key === "Escape" && editing) setEditing(false);
        });
    }
    window.ATCComponents = { register, mount };
})();
