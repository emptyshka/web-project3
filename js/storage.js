"use strict";

const GameStorage = (() => {
    const SESSION_KEY = "web-project3.session.v1";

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

        return {
            version: 1,
            current: copyState(data.current),
            previous: data.previous === null ? null : copyState(data.previous),
            isGameOver: data.isGameOver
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

    return { loadSession, saveSession, validateSession };
})();
