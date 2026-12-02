"use strict";

const GameLogic = (() => {
    const SIZE = 4;
    const DIRECTIONS = ["left", "right", "up", "down"];

    function createEmptyBoard() {
        return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
    }

    function cloneBoard(board) {
        return board.map(row => row.slice());
    }

    function mergeLine(line) {
        const values = [];
        let scoreGained = 0;

        for (const value of line) {
            if (value === 0) {
                continue;
            }

            values.push(value);

            // По заданию новая плитка может снова слиться за тот же ход.
            // Поэтому [4, 4, 4, 4] даёт [16, 0, 0, 0] и 32 очка.
            while (values.length > 1 && values.at(-1) === values.at(-2)) {
                const merged = values.pop() + values.pop();
                values.push(merged);
                scoreGained += merged;
            }
        }

        while (values.length < SIZE) {
            values.push(0);
        }

        return { values, scoreGained };
    }

    function getPosition(direction, line, offset) {
        switch (direction) {
            case "left": return { row: line, column: offset };
            case "right": return { row: line, column: SIZE - 1 - offset };
            case "up": return { row: offset, column: line };
            case "down": return { row: SIZE - 1 - offset, column: line };
        }
    }

    function slideBoard(board, direction) {
        if (!DIRECTIONS.includes(direction)) {
            throw new RangeError(`Неизвестное направление: ${direction}`);
        }

        const nextBoard = createEmptyBoard();
        let scoreGained = 0;
        let changed = false;

        for (let line = 0; line < SIZE; line += 1) {
            const positions = Array.from({ length: SIZE }, (_, offset) => getPosition(direction, line, offset));
            const values = positions.map(({ row, column }) => board[row][column]);
            const merged = mergeLine(values);
            scoreGained += merged.scoreGained;

            positions.forEach(({ row, column }, offset) => {
                nextBoard[row][column] = merged.values[offset];

                if (board[row][column] !== merged.values[offset]) {
                    changed = true;
                }
            });
        }

        return { board: nextBoard, scoreGained, changed };
    }

    function spawnTiles(board, count, random = Math.random) {
        const nextBoard = cloneBoard(board);
        const emptyCells = [];
        const spawned = [];

        nextBoard.forEach((row, rowIndex) => {
            row.forEach((value, column) => {
                if (value === 0) {
                    emptyCells.push({ row: rowIndex, column });
                }
            });
        });

        const tileCount = Math.min(count, emptyCells.length);

        for (let index = 0; index < tileCount; index += 1) {
            const emptyIndex = Math.floor(random() * emptyCells.length);
            const [position] = emptyCells.splice(emptyIndex, 1);
            const value = random() < 0.9 ? 2 : 4;
            nextBoard[position.row][position.column] = value;
            spawned.push({ ...position, value });
        }

        return { board: nextBoard, spawned };
    }

    function createInitialState(random = Math.random) {
        const { board } = spawnTiles(createEmptyBoard(), 2, random);
        return { board, score: 0 };
    }

    function applyMove(state, direction, random = Math.random) {
        const movement = slideBoard(state.board, direction);

        if (!movement.changed) {
            return { state, changed: false, scoreGained: 0, spawned: [] };
        }

        const count = random() < 0.5 ? 1 : 2;
        const { board, spawned } = spawnTiles(movement.board, count, random);

        return {
            state: { board, score: state.score + movement.scoreGained },
            changed: true,
            scoreGained: movement.scoreGained,
            spawned
        };
    }

    function hasMoves(board) {
        return DIRECTIONS.some(direction => slideBoard(board, direction).changed);
    }

    return { createEmptyBoard, mergeLine, slideBoard, spawnTiles, createInitialState, applyMove, hasMoves };
})();
