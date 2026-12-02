"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const source = ["game.js", "storage.js"].map(file => fs.readFileSync(path.join(__dirname, "../js", file), "utf8")).join("\n");
const plain = value => JSON.parse(JSON.stringify(value));
let passed = 0;

function environment(storage) {
    const values = new Map([["unrelated", "keep"]]);
    const scope = { localStorage: storage || { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) } };
    vm.runInNewContext(source + "\nthis.logic = GameLogic; this.storage = GameStorage;", scope);
    return { g: scope.logic, s: scope.storage, values };
}

function test(name, run) {
    try {
        run();
        passed += 1;
        console.log("PASS " + name);
    } catch (error) {
        console.error("FAIL " + name);
        throw error;
    }
}

const { g } = environment();
const dead = [[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]];
const initial = () => g.createInitialState(() => 0);

test("Примеры преподавателя и цепочки в обоих порядках", () => {
    for (const [line, values, scoreGained] of [
        [[4, 4, 4, 4], [16, 0, 0, 0], 32],
        [[16, 16, 2, 2], [32, 4, 0, 0], 36],
        [[2, 2, 2, 2], [8, 0, 0, 0], 16],
        [[2, 2, 4, 0], [8, 0, 0, 0], 12],
        [[4, 2, 2, 0], [8, 0, 0, 0], 12],
        [[8, 4, 2, 2], [16, 0, 0, 0], 28],
        [[2, 4, 4, 2], [2, 8, 2, 0], 8]
    ]) assert.deepEqual(plain(g.mergeLine(line)), { values, scoreGained });
});

test("625 рядов: независимое последовательное слияние и сохранение суммы", () => {
    const options = [0, 2, 4, 8, 16];
    for (const a of options) for (const b of options) for (const c of options) for (const d of options) {
        const line = [a, b, c, d];
        const expected = line.filter(Boolean);
        let scoreGained = 0;
        for (let i = 0; i < expected.length - 1;) {
            if (expected[i] !== expected[i + 1]) { i += 1; continue; }
            const value = expected[i] * 2;
            expected.splice(i, 2, value);
            scoreGained += value;
            i = Math.max(0, i - 1);
        }
        while (expected.length < 4) expected.push(0);
        assert.deepEqual(plain(g.mergeLine(line)), { values: expected, scoreGained });
        assert.equal(expected.reduce((s, v) => s + v, 0), line.reduce((s, v) => s + v, 0));
    }
});

test("Все направления: точные поля и очки", () => {
    const board = [[2, 0, 2, 4], [4, 4, 0, 0], [0, 2, 2, 0], [0, 0, 0, 0]];
    const expected = {
        left: [[[8, 0, 0, 0], [8, 0, 0, 0], [4, 0, 0, 0], [0, 0, 0, 0]], 24],
        right: [[[0, 0, 0, 8], [0, 0, 0, 8], [0, 0, 0, 4], [0, 0, 0, 0]], 24],
        up: [[[2, 4, 4, 4], [4, 2, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], 4],
        down: [[[0, 0, 0, 0], [0, 0, 0, 0], [2, 4, 0, 0], [4, 2, 4, 4]], 4]
    };
    for (const [direction, [result, score]] of Object.entries(expected)) {
        const move = g.slideBoard(board, direction);
        assert.deepEqual(plain(move.board), result);
        assert.equal(move.scoreGained, score);
    }
});

test("Бесполезный ход не расходует случайность и не меняет сессию", () => {
    const state = { board: [[2, 4, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], score: 20 };
    const result = g.applyMove(state, "left", () => { throw Error("Случайность вызвана"); });
    assert.equal(result.state, state);
    assert.equal(result.changed, false);
    assert.equal(result.spawned.length, 0);
});

test("Начальное поле и появление одной/двух плиток 2/4", () => {
    assert.equal(initial().board.flat().filter(Boolean).length, 2);
    assert.equal(initial().score, 0);
    assert.equal(g.applyMove(initial(), "left", () => 0).spawned.length, 1);
    const two = g.applyMove(initial(), "left", () => 0.999999);
    assert.equal(two.spawned.length, 2);
    assert(two.spawned.every(tile => tile.value === 4));
    const nearlyFull = plain(dead); nearlyFull[3][3] = 0;
    assert.equal(g.spawnTiles(nearlyFull, 2, () => 0).spawned.length, 1);
});

test("Полное поле: проигрыш, горизонтальное и вертикальное слияние", () => {
    assert.equal(g.hasMoves(dead), false);
    const horizontal = plain(dead); horizontal[0][1] = 2;
    const vertical = plain(dead); vertical[1][0] = 2;
    assert.equal(g.hasMoves(horizontal), true);
    assert.equal(g.hasMoves(vertical), true);
});

test("10 000 ходов: очки, масса, пустые позиции и траектории анимации", () => {
    let seed = 20261202;
    const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const sum = board => board.flat().reduce((s, v) => s + v, 0);
    for (let run = 0; run < 100; run += 1) {
        let state = g.createInitialState(random);
        for (let step = 0; step < 100; step += 1) {
            const before = plain(state);
            const direction = ["left", "right", "up", "down"][Math.floor(random() * 4)];
            const movement = g.slideBoard(state.board, direction);
            const result = g.applyMove(state, direction, random);
            assert.deepEqual(plain(state), before);
            assert.equal(result.state.score, state.score + movement.scoreGained);
            assert.equal(sum(result.state.board), sum(state.board) + result.spawned.reduce((s, tile) => s + tile.value, 0));
            assert.equal(new Set(result.spawned.map(t => `${t.row},${t.column}`)).size, result.spawned.length);
            for (const tile of result.spawned) assert.equal(movement.board[tile.row][tile.column], 0);
            if (result.changed) {
                assert(result.spawned.length >= 1 && result.spawned.length <= 2);
                assert.equal(result.moves.length, state.board.flat().filter(Boolean).length);
                assert.equal(new Set(result.moves.map(t => `${t.from.row},${t.from.column}`)).size, result.moves.length);
                const destinations = new Map();
                for (const tile of result.moves) {
                    assert.equal(state.board[tile.from.row][tile.from.column], tile.value);
                    const key = `${tile.to.row},${tile.to.column}`;
                    destinations.set(key, (destinations.get(key) || 0) + tile.value);
                }
                for (const [key, value] of destinations) {
                    const [row, column] = key.split(",").map(Number);
                    assert.equal(movement.board[row][column], value);
                }
            }
            state = result.state;
        }
    }
});

test("Сессия с отменой и завершенная игра восстанавливаются", () => {
    const { s, values } = environment();
    const previous = initial();
    const current = g.applyMove(previous, "left", () => 0).state;
    const session = { version: 1, current, previous, isGameOver: false, sessionId: "test", recordSaved: false };
    assert(s.saveSession(session));
    assert.deepEqual(plain(s.loadSession().session), plain(session));
    assert(s.saveSession({ ...session, current: { board: dead, score: 32 }, previous: null, isGameOver: true, recordSaved: true }));
    assert.equal(s.loadSession().session.recordSaved, true);
    assert.equal(values.get("unrelated"), "keep");
});

test("Поврежденная сессия и неверные значения отклоняются", () => {
    const { s, values } = environment();
    const session = { version: 1, current: initial(), previous: null, isGameOver: false };
    for (const modify of [d => d.version = 2, d => d.current.score = -1, d => d.current.score = 1.5,
        d => d.current.board[0][0] = 3, d => d.current.board[0][0] = "2", d => d.current.board.pop(),
        d => d.current.board[0].pop(), d => d.current.board[0][0] = Infinity,
        d => d.isGameOver = true, d => d.recordSaved = true, d => delete d.previous]) {
        const data = plain(session); modify(data); assert.equal(s.validateSession(data), null);
    }
    values.set("web-project3.session.v1", "{broken");
    assert.equal(s.loadSession().status, "invalid");
    assert.equal(values.get("web-project3.session.v1"), "{broken");
});

test("Топ-10, имена, даты, повтор записи и восстановление", () => {
    const { s, values } = environment();
    for (let i = 0; i < 12; i += 1) assert(s.saveRecord({ id: `id-${i}`, name: ` Игрок ${i} `, score: i * 4, date: new Date(2026, 11, 2, 10, i).toISOString() }).ok);
    const records = s.loadRecords().records;
    assert.equal(records.length, 10); assert.equal(records[0].score, 44); assert.equal(records[9].score, 8);
    assert.equal(records[0].name, "Игрок 11");
    const before = values.get("web-project3.records.v1");
    assert(s.saveRecord({ ...records[0], name: "Повтор", score: 999 }).ok);
    assert.equal(values.get("web-project3.records.v1"), before);
    assert.equal(s.saveRecord({ id: "blank", name: " ", score: 0, date: new Date().toISOString() }).ok, false);
    assert.equal(s.saveRecord({ id: "date", name: "Имя", score: 0, date: "bad" }).ok, false);
    assert.equal(values.get("unrelated"), "keep");
});

test("Поврежденные рекорды не перезаписываются", () => {
    const { s, values } = environment(); values.set("web-project3.records.v1", "{broken");
    assert.equal(s.loadRecords().status, "invalid");
    assert.equal(s.saveRecord({ id: "id", name: "Имя", score: 0, date: new Date().toISOString() }).ok, false);
    assert.equal(values.get("web-project3.records.v1"), "{broken");
});

test("Запрет доступа и переполнение localStorage обработаны", () => {
    const { s } = environment({ getItem() { throw Error("SecurityError"); }, setItem() { throw Error("QuotaExceededError"); } });
    assert.equal(s.loadSession().status, "unavailable");
    assert.equal(s.loadRecords().status, "unavailable");
    assert.equal(s.saveSession({ version: 1, current: initial(), previous: null, isGameOver: false }), false);
    const quota = environment({ getItem() { return null; }, setItem() { throw Error("QuotaExceededError"); } }).s;
    assert.equal(quota.saveRecord({ id: "id", name: "Имя", score: 0, date: new Date().toISOString() }).ok, false);
});

console.log(`\nПройдено: ${passed} групп проверок.`);
