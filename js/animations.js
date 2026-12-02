"use strict";

const GameAnimations = (() => {
    async function play(ui, result, render) {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches
            || typeof ui.board.animate !== "function") {
            render();
            return;
        }

        const layer = document.createElement("div");
        layer.className = "board__animation-layer";
        layer.setAttribute("aria-hidden", "true");
        const boardRect = ui.board.getBoundingClientRect();
        const travels = [];

        for (const move of result.moves) {
            const source = ui.cells[move.from.row * 4 + move.from.column].getBoundingClientRect();
            const target = ui.cells[move.to.row * 4 + move.to.column].getBoundingClientRect();
            const tile = document.createElement("div");
            tile.className = "board__cell board__moving-tile";
            tile.dataset.value = move.value;
            tile.textContent = move.value;
            tile.style.left = `${source.left - boardRect.left - ui.board.clientLeft}px`;
            tile.style.top = `${source.top - boardRect.top - ui.board.clientTop}px`;
            tile.style.width = `${source.width}px`;
            tile.style.height = `${source.height}px`;
            layer.append(tile);
            travels.push({ tile, dx: target.left - source.left, dy: target.top - source.top });
        }

        ui.board.append(layer);
        ui.board.classList.add("board--animating");

        try {
            await Promise.all(travels.map(({ tile, dx, dy }) => tile.animate([
                { transform: "translate(0, 0)" },
                { transform: `translate(${dx}px, ${dy}px)` }
            ], { duration: 160, easing: "ease-in-out", fill: "forwards" }).finished.catch(() => {})));

            layer.remove();
            ui.board.classList.remove("board--animating");
            render();

            const effects = [];

            for (const { row, column } of result.merged) {
                effects.push(ui.cells[row * 4 + column].animate([
                    { transform: "scale(0.85)" }, { transform: "scale(1.12)" }, { transform: "scale(1)" }
                ], { duration: 160, easing: "ease-out" }));
            }

            for (const { row, column } of result.spawned) {
                effects.push(ui.cells[row * 4 + column].animate([
                    { transform: "scale(0.2)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }
                ], { duration: 160, easing: "ease-out" }));
            }

            await Promise.all(effects.map(effect => effect.finished.catch(() => {})));
        } finally {
            layer.remove();
            ui.board.classList.remove("board--animating");
        }
    }

    return { play };
})();
