/* Pure state transitions, also exercised by the Python/QuickJS test suite. */
(function (global) {
    "use strict";
    function create(duration = 900000) {
        return { duration, remaining: duration, end: null, status: "ready", run: 0 };
    }
    function remaining(state, now) {
        return state.status === "running" ? Math.max(0, state.end - now) : state.remaining;
    }
    function step(state, action, now, duration) {
        const next = { ...state };
        if (action === "set") return { ...create(duration), run: state.run };
        if (action === "reset") return { ...create(state.duration), run: state.run };
        if (action === "toggle") {
            if (state.status === "running") {
                next.remaining = remaining(state, now);
                next.status = next.remaining === 0 ? "finished" : "paused";
                next.end = null;
            } else {
                next.remaining = state.status === "finished" ? state.duration : state.remaining;
                next.end = now + next.remaining;
                next.status = "running";
                if (state.status !== "paused") next.run += 1;
            }
        }
        if (action === "tick" && state.status === "running" && remaining(state, now) === 0) {
            next.remaining = 0;
            next.end = null;
            next.status = "finished";
        }
        return next;
    }
    function format(ms) {
        const seconds = Math.ceil(Math.max(0, ms) / 1000);
        return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
    }
    function parse(minutes, seconds) {
        if (String(minutes).trim() === "" || String(seconds).trim() === "") return null;
        const m = Number(minutes), s = Number(seconds);
        if (!Number.isInteger(m) || !Number.isInteger(s) || m < 0 || m > 99 || s < 0 || s > 59 || m + s === 0) return null;
        return (m * 60 + s) * 1000;
    }
    function shouldHide(elapsed, focused) {
        return elapsed >= 5000 && !focused;
    }
    global.ATCTimerCore = { create, remaining, step, format, parse, shouldHide };
})(globalThis);
