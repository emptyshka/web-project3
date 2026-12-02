"use strict";

const testRoot = document.createElement("main");
testRoot.style.maxWidth = "60rem";
testRoot.style.margin = "auto";
const title = document.createElement("h1");
title.textContent = "Проверки игры 2048";
const description = document.createElement("p");
description.textContent = "Сценарии работают с хранилищем в памяти. Сохранения основной игры не изменяются.";
const runButton = document.createElement("button");
runButton.type = "button";
runButton.className = "button button--primary";
runButton.textContent = "Запустить проверки";
const summary = document.createElement("p");
summary.id = "test-summary";
summary.setAttribute("role", "status");
const results = document.createElement("ol");
const frameHost = document.createElement("div");
frameHost.style.overflow = "auto";
testRoot.append(title, description, runButton, summary, results, frameHost);
document.body.append(testRoot);
window.testFixtures = new Map();
let fixtureCounter = 0;

function assert(condition, message) {
    if (!condition) throw new Error(message);
}

function equal(actual, expected, message) {
    assert(JSON.stringify(actual) === JSON.stringify(expected), message);
}

const startBoard = [[0, 0, 0, 0], [0, 2, 2, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
const deadBoard = [[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]];

async function loadFixture(options = {}) {
    const id = String(++fixtureCounter);
    const values = new Map([["unrelated", "keep"]]);
    const data = {
        version: 1, current: { board: options.board || startBoard, score: 24 }, previous: null,
        isGameOver: options.over || false, sessionId: `fixture-${id}`, recordSaved: false
    };
    values.set("web-project3.session.v1", JSON.stringify(data));
    if (options.mode === "corrupt") values.set("web-project3.session.v1", "{broken");
    if (options.records) values.set("web-project3.records.v1", JSON.stringify({ version: 1, records: options.records }));
    const spec = { values, mode: options.mode || "normal", reduced: options.reduced || false };
    window.testFixtures.set(id, spec);
    const frame = document.createElement("iframe");
    frame.title = "Проверяемая игра";
    frame.style.width = "100%";
    frame.style.height = "760px";
    frame.style.border = "1px solid #bdcce6";
    const loaded = new Promise(resolve => frame.addEventListener("load", resolve, { once: true }));
    frame.src = `./fixture.html?id=${id}`;
    frameHost.replaceChildren(frame);
    await loaded;
    return {
        frame, spec,
        get w() { return frame.contentWindow; },
        get d() { return frame.contentDocument; },
        async reload() {
            const ready = new Promise(resolve => frame.addEventListener("load", resolve, { once: true }));
            frame.contentWindow.location.reload();
            await ready;
        }
    };
}

function state(f) {
    return {
        values: [...f.d.querySelectorAll(".board__row .board__cell")].map(cell => Number(cell.dataset.value)),
        score: Number(f.d.querySelector("#score").textContent),
        undoDisabled: f.w.gameUI ? f.w.gameUI.undoButton.disabled : f.d.querySelectorAll(".game__toolbar button")[1].disabled
    };
}

async function idle(f) {
    const start = performance.now();
    while (f.d.querySelector("#board").getAttribute("aria-busy") === "true") {
        assert(performance.now() - start < 3000, "Анимация не завершилась");
        await new Promise(resolve => requestAnimationFrame(resolve));
    }
}

function key(f, value, target = f.d.querySelector("#board")) {
    const event = new f.w.KeyboardEvent("keydown", { key: value, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
}

const checks = [
    ["Поле 4×4, подписи и пустая таблица", async () => {
        const f = await loadFixture();
        assert(f.d.querySelectorAll('[role="row"]').length === 4, "Число строк");
        assert(f.d.querySelectorAll('[role="gridcell"]').length === 16, "Число клеток");
        assert(f.d.querySelector('label[for="player-name"]'), "Подпись имени");
        f.w.openLeaderboard();
        assert(f.d.querySelector("#leaderboard-dialog").open, "Таблица не открылась");
        assert(f.d.querySelectorAll("#leaderboard-body tr").length === 0, "Пустая таблица");
    }],
    ["Четыре стрелки и четыре мобильные кнопки", async () => {
        const cases = [
            ["ArrowLeft", "left", [2, 0, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 28],
            ["ArrowRight", "right", [2, 0, 0, 0, 0, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0, 0], 28],
            ["ArrowUp", "up", [2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 24],
            ["ArrowDown", "down", [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 2, 0], 24]
        ];
        for (const [arrow, direction, expected, score] of cases) for (const mode of ["key", "button"]) {
            const f = await loadFixture();
            if (mode === "key") assert(key(f, arrow).defaultPrevented, "Стрелка прокручивает страницу");
            else f.d.querySelector(`[data-direction="${direction}"]`).click();
            await idle(f);
            equal(state(f).values, expected, arrow + " " + mode);
            assert(state(f).score === score, "Счёт " + arrow);
        }
    }],
    ["Отмена поля и счёта, бесполезный ход и запрет второй отмены", async () => {
        const f = await loadFixture(); const before = state(f);
        await f.w.playMove("left"); const moved = state(f);
        await f.w.playMove("left"); equal(state(f), moved, "Бесполезный ход изменил состояние");
        assert(f.w.undoMove(), "Отмена недоступна"); equal(state(f), before, "Поле/счёт не восстановлены");
        assert(!f.w.undoMove(), "Повторная отмена разрешена");
        await f.w.playMove("left"); const first = state(f); await f.w.playMove("right");
        f.w.undoMove(); equal(state(f).values, first.values, "Отменён не последний ход");
    }],
    ["Новая игра без перезагрузки", async () => {
        const f = await loadFixture(); await f.w.playMove("left");
        const sameDocument = f.d; f.w.startNewGame();
        assert(f.d === sameDocument, "Страница перезагрузилась");
        assert(state(f).score === 0 && state(f).values.filter(Boolean).length === 2 && state(f).undoDisabled, "Сброс состояния");
        assert(f.spec.values.get("unrelated") === "keep", "Посторонние данные затронуты");
    }],
    ["Проигрыш после новой плитки и запрет отмены", async () => {
        const f = await loadFixture({ board: [[0, 4, 8, 16], [32, 64, 128, 256], [64, 128, 256, 512], [128, 256, 512, 1024]] });
        await f.w.playMove("left");
        assert(f.d.querySelector("#game-over-dialog").open, "Проигрыш не показан");
        const before = state(f); assert(!f.w.undoMove(), "Отмена после проигрыша");
        await f.w.playMove("right"); equal(state(f), before, "Движение после проигрыша");
        assert(f.d.querySelector(".mobile-controls").hidden, "Кнопки видны при проигрыше");
        f.d.querySelector(".game-over > button").click(); assert(state(f).score === 0, "Перезапуск после проигрыша");
    }],
    ["Полное поле с доступным слиянием продолжает игру", async () => {
        const board = deadBoard.map(row => row.slice()); board[0][1] = 2;
        const f = await loadFixture({ board });
        assert(!f.d.querySelector("#game-over-dialog").open, "Ложный проигрыш");
        await f.w.playMove("left"); assert(state(f).score === 28, "Слияние на полном поле");
    }],
    ["Перезагрузка сохраняет ход, отмену и новую игру", async () => {
        const f = await loadFixture(); const before = state(f);
        await f.w.playMove("left"); const moved = state(f); await f.reload();
        equal(state(f), moved, "Лишние плитки/потеря хода после загрузки");
        assert(f.w.undoMove(), "Отмена не восстановлена"); equal(state(f), before, "Отмена после загрузки");
        await f.reload(); equal(state(f), before, "Отмена не сохранена");
        f.w.startNewGame(); const fresh = state(f); await f.reload(); equal(state(f), fresh, "Новая игра не сохранена");
    }],
    ["Рекорды блокируют команды, ввод имени не перехватывается", async () => {
        const f = await loadFixture(); const before = state(f); f.w.openLeaderboard();
        await Promise.resolve(); key(f, "ArrowLeft", f.d.querySelector(".leaderboard button"));
        equal(state(f), before, "Ход в таблице"); assert(f.d.querySelector(".mobile-controls").hidden, "Кнопки не скрыты");
        f.d.querySelector(".leaderboard button").click();
        const input = f.d.createElement("input"); f.d.body.append(input);
        assert(!key(f, "ArrowLeft", input).defaultPrevented, "Перехват ввода"); equal(state(f), before, "Ход при вводе");
    }],
    ["Имя, сохранение, подтверждение и защита от дубля после перезагрузки", async () => {
        const f = await loadFixture({ board: deadBoard, over: true });
        const input = f.d.querySelector("#player-name"); const form = f.d.querySelector(".record-form");
        input.value = "   "; form.requestSubmit(); assert(input.validity.customError, "Приняты пробелы");
        input.value = "<b>Газиз</b>"; input.dispatchEvent(new f.w.Event("input")); form.requestSubmit();
        assert(form.hidden && f.d.querySelector("#game-over-message").textContent === "Ваш рекорд сохранен.", "Нет подтверждения");
        await f.reload(); assert(f.d.querySelector(".record-form").hidden, "Форма появилась повторно");
        f.w.submitRecord(new f.w.Event("submit", { cancelable: true })); f.w.openLeaderboard();
        assert(f.d.querySelectorAll("#leaderboard-body tr").length === 1, "Повтор результата");
        assert(!f.d.querySelector("#leaderboard-body b"), "Имя интерпретировано как HTML");
        assert(f.d.querySelectorAll("#leaderboard-body td")[1].textContent === "<b>Газиз</b>", "Имя потеряно");
        f.d.querySelector(".leaderboard button").click(); assert(f.d.querySelector("#game-over-dialog").open, "Нет возврата из таблицы");
    }],
    ["Топ-10 с датами, сортировкой и сохранением при новой игре", async () => {
        const records = Array.from({ length: 12 }, (_, i) => ({ id: `record-${i}`, name: `Игрок ${i}`, score: i * 4, date: new Date(2026, 11, 2, 10, i).toISOString() }));
        const f = await loadFixture({ records }); f.w.openLeaderboard();
        const rows = [...f.d.querySelectorAll("#leaderboard-body tr")];
        assert(rows.length === 10 && rows[0].cells[2].textContent === "44" && rows[9].cells[2].textContent === "8", "Порядок топ-10");
        assert(rows.every(row => /\d{2}\.\d{2}\.\d{4}/.test(row.cells[3].textContent)), "Нет дат");
        f.d.querySelector(".leaderboard button").click(); f.w.startNewGame(); f.w.openLeaderboard();
        assert(f.d.querySelectorAll("#leaderboard-body tr").length === 10, "Рекорды потеряны");
    }],
    ["Поврежденное и недоступное хранилище не останавливают игру", async () => {
        for (const mode of ["corrupt", "unavailable", "quota"]) {
            const f = await loadFixture({ mode });
            assert(!f.d.querySelector('.game > [role="status"]').hidden, "Нет сообщения: " + mode);
            const scoreBefore = state(f).score;
            await f.w.playMove("left"); assert(state(f).score === scoreBefore + 4, "Игра остановилась: " + mode);
            assert(f.spec.values.get("unrelated") === "keep", "Посторонний ключ изменён");
        }
    }],
    ["Быстрые команды: одна цепочка, анимации, блокировка и очистка", async () => {
        const f = await loadFixture({ board: [[4, 4, 4, 4], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]] });
        const moving = f.w.playMove("left");
        assert(f.d.querySelectorAll(".board__moving-tile").length === 4, "Нет движущихся плиток");
        assert(!f.w.undoMove(), "Отмена во время анимации");
        assert(key(f, "ArrowDown").defaultPrevented, "Повторная стрелка прокручивает страницу");
        await f.w.playMove("right"); await moving;
        assert(state(f).score === 56 && state(f).values[0] === 16, "Выполнены лишние ходы");
        assert(f.spec.animations.filter(a => a.moving).length === 4 && f.spec.animations.filter(a => !a.moving).length === 2, "Нет движения/слияния/появления");
        assert(f.d.querySelectorAll(".board__moving-tile").length === 0, "Остались временные плитки");
        assert(f.d.querySelector("#board").getAttribute("aria-busy") === "false", "Управление заблокировано");
    }],
    ["Загрузка во время анимации сохраняет завершённый ход", async () => {
        const f = await loadFixture();
        key(f, "ArrowLeft");
        const saved = JSON.parse(f.spec.values.get("web-project3.session.v1"));
        await f.reload();
        equal(state(f).values, saved.current.board.flat(), "Потерян ход во время перезагрузки");
        assert(state(f).score === saved.current.score && !state(f).undoDisabled, "Потерян счёт/отмена");
    }],
    ["Уменьшение движения: тот же результат без анимаций", async () => {
        const f = await loadFixture({ reduced: true }); await f.w.playMove("left");
        assert(state(f).score === 28 && f.spec.animations.length === 0, "Режим уменьшения движения");
    }],
    ["Адаптивность 320, 390, 768 и 1440 пикселей", async () => {
        const f = await loadFixture();
        for (const width of [320, 390, 768, 1440]) {
            f.frame.style.width = width + "px";
            await new Promise(resolve => requestAnimationFrame(resolve));
            assert(f.d.documentElement.scrollWidth <= f.w.innerWidth, "Переполнение " + width);
            const board = f.d.querySelector("#board").getBoundingClientRect();
            assert(Math.abs(board.width - board.height) < 1, "Поле не квадратное " + width);
            const display = f.w.getComputedStyle(f.d.querySelector(".mobile-controls")).display;
            if (width <= 768) assert(display === "grid", "Нет мобильных кнопок " + width);
        }
    }]
];

runButton.addEventListener("click", async () => {
    runButton.disabled = true;
    results.replaceChildren();
    summary.dataset.status = "running";
    let passed = 0;
    for (const [name, run] of checks) {
        const item = document.createElement("li");
        item.style.marginBottom = "0.7rem";
        summary.textContent = "Проверяется: " + name;
        try {
            await run(); passed += 1; item.textContent = "Пройдено: " + name;
        } catch (error) {
            item.textContent = "Ошибка: " + name + ". " + error.message;
            item.style.color = "#b33a35";
        }
        results.append(item);
    }
    summary.dataset.status = passed === checks.length ? "passed" : "failed";
    summary.textContent = `Пройдено ${passed} из ${checks.length} браузерных проверок.`;
    runButton.disabled = false;
});
