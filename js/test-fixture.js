"use strict";

// Этот файл подключается только в tests/fixture.html.
const fixtureId = new URLSearchParams(location.search).get("id");
const fixture = window.parent.testFixtures?.get(fixtureId) || { values: new Map(), mode: "normal" };
Math.random = () => 0;

Object.defineProperty(window, "localStorage", {
    get() {
        if (fixture.mode === "unavailable") throw new Error("SecurityError");
        return {
            getItem(key) { return fixture.values.get(key) ?? null; },
            setItem(key, value) {
                if (fixture.mode === "quota") throw new Error("QuotaExceededError");
                fixture.values.set(key, value);
            }
        };
    }
});

if (fixture.reduced) {
    const nativeMatchMedia = window.matchMedia.bind(window);
    window.matchMedia = query => query === "(prefers-reduced-motion: reduce)" ? { matches: true } : nativeMatchMedia(query);
}

fixture.animations = [];
const nativeAnimate = Element.prototype.animate;
Element.prototype.animate = function (frames, options) {
    fixture.animations.push({ moving: this.classList.contains("board__moving-tile"), frames });
    return nativeAnimate.call(this, frames, options);
};
