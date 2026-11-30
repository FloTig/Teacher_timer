(function () {
    "use strict";
    window.ATCTimer = { mount };
    function mount() {
        const root = document.getElementById("timer-app");
        if (!root || root.dataset.mounted) return;
        root.dataset.mounted = "true";
        window.ATCComponents?.mount();
        const core = window.ATCTimerCore;
        const el = id => document.getElementById(id);
        const chrome = [...root.querySelectorAll(".teacher-chrome")];
        const presets = [1, 3, 5, 10, 15];
        let state = core.create(), lastActivity = Date.now(), dormant = false;
        let sound = true, audio = null, soundedRun = -1, previousStatus = null;
        let suppressClickUntil = 0, pointerFocus = false, lastDisplay = "";
        const notice = message => { el("notice").textContent = message; };
        const fullscreen = () => document.fullscreenElement === root;
        const props = (id, values) => window.dash_clientside.set_props(id, values);

        function show() {
            lastActivity = Date.now();
            dormant = false;
            root.classList.remove("dormant");
            chrome.forEach(node => { node.inert = false; node.removeAttribute("aria-hidden"); });
        }
        function hide() {
            dormant = true;
            root.classList.add("dormant");
            chrome.forEach(node => { node.inert = true; node.setAttribute("aria-hidden", "true"); });
        }
        async function prepareAudio() {
            if (!sound) return;
            try {
                const Context = window.AudioContext || window.webkitAudioContext;
                if (!Context) throw new Error("Audio unavailable");
                if (!audio) audio = new Context();
                if (audio.state !== "running") await audio.resume();
            } catch (_) { notice("Geluid is niet beschikbaar in deze browser. De timer verandert wel van kleur."); }
        }
        function chime() {
            if (!sound) return;
            if (!audio || audio.state !== "running") {
                notice("Het geluid is geblokkeerd. De tijd is om.");
                return;
            }
            [660, 880].forEach((frequency, i) => {
                const oscillator = audio.createOscillator(), gain = audio.createGain();
                const start = audio.currentTime + i * 0.22;
                oscillator.type = "sine";
                oscillator.frequency.value = frequency;
                gain.gain.setValueAtTime(0, start);
                gain.gain.linearRampToValueAtTime(0.16, start + 0.025);
                gain.gain.exponentialRampToValueAtTime(0.001, start + 0.65);
                oscillator.connect(gain); gain.connect(audio.destination);
                oscillator.start(start); oscillator.stop(start + 0.7);
                oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
            });
        }
        function render() {
            const now = Date.now();
            state = core.step(state, "tick", now);
            const display = core.format(core.remaining(state, now));
            if (display !== lastDisplay) {
                el("timer-digits").textContent = display;
                document.title = `${display} · ATC Timer`;
                lastDisplay = display;
            }
            if (previousStatus !== state.status) {
                root.dataset.status = state.status;
                el("start-pause").textContent = { ready: "Start", running: "Pauze", paused: "Verder", finished: "Start opnieuw" }[state.status];
                props("minutes", { disabled: state.status === "running" });
                props("seconds", { disabled: state.status === "running" });
                presets.forEach(n => { el(`preset-${n}`).disabled = state.status === "running"; });
                if (state.status !== "running") show();
                previousStatus = state.status;
            }
            if (state.status === "finished" && soundedRun !== state.run) {
                soundedRun = state.run;
                chime();
            }
            const focused = root.dataset.editing === "true" || chrome.some(node => node.contains(document.activeElement));
            if (!dormant && core.shouldHide(now - lastActivity, focused)) hide();
        }
        function dispatch(action, duration) {
            show();
            state = core.step(state, action, Date.now(), duration);
            render();
        }
        function setDuration(duration, updateInputs) {
            dispatch("set", duration);
            if (updateInputs) {
                props("minutes", { value: Math.floor(duration / 60000) });
                props("seconds", { value: (duration / 1000) % 60 });
            }
            presets.forEach(n => el(`preset-${n}`).setAttribute("aria-pressed", String(duration === n * 60000)));
            el("start-pause").disabled = false;
            ["minutes", "seconds"].forEach(id => el(id).removeAttribute("aria-invalid"));
            notice("");
        }
        function readInputs() {
            const duration = core.parse(el("minutes").value, el("seconds").value);
            el("start-pause").disabled = duration === null;
            ["minutes", "seconds"].forEach(id => el(id).setAttribute("aria-invalid", String(duration === null)));
            if (duration === null) {
                notice("Kies een tijd tussen 00:01 en 99:59 in hele minuten en seconden.");
                return;
            }
            setDuration(duration, false);
        }
        ["minutes", "seconds"].forEach(id => el(id).addEventListener("input", readInputs));
        presets.forEach(n => el(`preset-${n}`).addEventListener("click", () => {
            if (state.status !== "running") setDuration(n * 60000, true);
        }));
        el("start-pause").addEventListener("click", () => {
            notice("");
            if (state.status !== "running") prepareAudio();
            dispatch("toggle");
        });
        el("reset").addEventListener("click", () => {
            dispatch("reset");
            setDuration(state.duration, true);
        });
        el("sound").addEventListener("click", () => {
            sound = !sound;
            el("sound").setAttribute("title", sound ? "Geluid uitschakelen" : "Geluid inschakelen");
            el("sound").setAttribute("aria-pressed", String(sound));
            if (sound) prepareAudio();
            show();
        });
        async function toggleFullscreen() {
            try {
                if (fullscreen()) await document.exitFullscreen();
                else if (root.requestFullscreen) await root.requestFullscreen();
                else throw new Error("Fullscreen unavailable");
            } catch (_) { notice("Volledig scherm is hier niet beschikbaar. Je kunt de timer gewoon blijven gebruiken."); }
            show();
        }
        document.addEventListener("fullscreenchange", show);
        // Pointer focus should not pin the toolbar open; deliberate keyboard focus does.
        root.addEventListener("pointerdown", event => {
            pointerFocus = true;
            if (dormant) {
                suppressClickUntil = Date.now() + 1000;
                event.preventDefault(); event.stopPropagation();
            }
            show();
        }, true);
        root.addEventListener("click", event => {
            if (Date.now() < suppressClickUntil) {
                event.preventDefault(); event.stopImmediatePropagation();
                suppressClickUntil = 0;
            }
        }, true);
        root.addEventListener("click", event => {
            if (pointerFocus && document.activeElement?.closest("button")) document.activeElement.blur();
            pointerFocus = false;
            show();
        });
        root.addEventListener("pointermove", event => {
            if (event.pointerType === "mouse" || event.pointerType === "pen") show();
        });
        document.addEventListener("keydown", event => {
            pointerFocus = false;
            if (event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "f") {
                event.preventDefault();
                event.stopPropagation();
                if (!event.repeat) toggleFullscreen();
                return;
            }
            if (dormant && event.key !== "Tab" && event.key !== "Escape") {
                event.preventDefault(); event.stopPropagation();
            }
            show();
        }, true);
        root.addEventListener("focusin", show);
        root.addEventListener("focusout", () => { lastActivity = Date.now(); });
        document.addEventListener("visibilitychange", render);
        window.addEventListener("pageshow", render);
        render();
        window.setInterval(render, 100);
    }
})();
