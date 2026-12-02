"use strict";

const GameStorage = (() => {
    const SESSION_KEY = "web-project3.session.v1";
    const RECORDS_KEY = "web-project3.records.v1";
    let idCounter = 0;

    function createSessionId() {
        return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
            ? crypto.randomUUID()
            : `${Date.now()}-${++idCounter}-${Math.random().toString(36).slice(2)}`;
    }

    function isValidState(state) {
        return state !== null && typeof state === "object"
            && Number.isSafeInteger(state.score) && state.score >= 0
            && Array.isArray(state.board) && state.board.length === 4
            && state.board.every(row => Array.isArray(row) && row.length === 4
                && row.every(value => Number.isSafeInteger(value) && (value === 0
                    || (value >= 2 && 2 ** Math.round(Math.log2(value)) === value))))
            && state.board.some(row => row.some(value => value !== 0));
    }

    function copyState(state) {
        return { board: state.board.map(row => row.slice()), score: state.score };
    }

    function validateSession(data) {
        if (!data || data.version !== 1 || !isValidState(data.current)
            || typeof data.isGameOver !== "boolean"
            || data.isGameOver !== !GameLogic.hasMoves(data.current.board)) {
            return null;
        }

        if (data.previous !== null && (!isValidState(data.previous)
            || data.previous.score > data.current.score || !GameLogic.hasMoves(data.previous.board))) {
            return null;
        }

        if (data.isGameOver && data.previous !== null) {
            return null;
        }

        if ((data.sessionId !== undefined && data.sessionId !== null
                && (typeof data.sessionId !== "string" || !data.sessionId || data.sessionId.length > 100))
            || (data.recordSaved !== undefined && typeof data.recordSaved !== "boolean")
            || (data.recordSaved && !data.isGameOver)) {
            return null;
        }

        return {
            version: 1,
            current: copyState(data.current),
            previous: data.previous === null ? null : copyState(data.previous),
            isGameOver: data.isGameOver,
            sessionId: data.sessionId || null,
            recordSaved: data.recordSaved || false
        };
    }

    function loadSession() {
        let raw;

        try {
            raw = localStorage.getItem(SESSION_KEY);
        } catch {
            return { session: null, status: "unavailable" };
        }

        if (raw === null) {
            return { session: null, status: "missing" };
        }

        try {
            const session = validateSession(JSON.parse(raw));
            return { session, status: session ? "loaded" : "invalid" };
        } catch {
            return { session: null, status: "invalid" };
        }
    }

    function saveSession(data) {
        const session = validateSession(data);

        if (session === null) {
            return false;
        }

        try {
            localStorage.setItem(SESSION_KEY, JSON.stringify(session));
            return true;
        } catch {
            return false;
        }
    }

    function isValidRecord(record) {
        return record && typeof record.id === "string" && record.id.length > 0 && record.id.length <= 100
            && typeof record.name === "string" && record.name.trim().length > 0 && record.name.length <= 30
            && Number.isSafeInteger(record.score) && record.score >= 0
            && typeof record.date === "string" && Number.isFinite(Date.parse(record.date));
    }

    function sortRecords(records) {
        return records.slice().sort((a, b) => b.score - a.score || Date.parse(a.date) - Date.parse(b.date)).slice(0, 10);
    }

    function loadRecords() {
        let raw;

        try {
            raw = localStorage.getItem(RECORDS_KEY);
        } catch {
            return { records: [], status: "unavailable" };
        }

        if (raw === null) {
            return { records: [], status: "missing" };
        }

        try {
            const data = JSON.parse(raw);

            if (!data || data.version !== 1 || !Array.isArray(data.records)
                || !data.records.every(isValidRecord)
                || new Set(data.records.map(record => record.id)).size !== data.records.length) {
                return { records: [], status: "invalid" };
            }

            return { records: sortRecords(data.records), status: "loaded" };
        } catch {
            return { records: [], status: "invalid" };
        }
    }

    function saveRecord(record) {
        if (!isValidRecord(record)) {
            return { ok: false, status: "invalid-record" };
        }

        const loaded = loadRecords();

        if (loaded.status === "invalid" || loaded.status === "unavailable") {
            return { ok: false, status: loaded.status };
        }

        if (loaded.records.some(item => item.id === record.id)) {
            return { ok: true };
        }

        const records = sortRecords([...loaded.records, { id: record.id, name: record.name.trim(), score: record.score, date: record.date }]);

        try {
            localStorage.setItem(RECORDS_KEY, JSON.stringify({ version: 1, records }));
            return { ok: true };
        } catch {
            return { ok: false, status: "unavailable" };
        }
    }

    return { loadSession, saveSession, validateSession, createSessionId, loadRecords, saveRecord };
})();
