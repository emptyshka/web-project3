"use strict";

function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined) {
        element.textContent = text;
    }

    return element;
}

function createButton(text, className) {
    const button = createElement("button", className, text);
    button.type = "button";
    return button;
}

function createBoard() {
    const board = createElement("div", "board");
    board.id = "board";
    board.tabIndex = 0;
    board.setAttribute("role", "grid");
    board.setAttribute("aria-label", "Игровое поле 4 на 4");
    board.setAttribute("aria-rowcount", "4");
    board.setAttribute("aria-colcount", "4");
    board.setAttribute("aria-describedby", "game-help");

    const cells = [];

    for (let row = 0; row < 4; row += 1) {
        const rowElement = createElement("div", "board__row");
        rowElement.setAttribute("role", "row");

        for (let column = 0; column < 4; column += 1) {
            const cell = createElement("div", "board__cell");
            cell.setAttribute("role", "gridcell");
            cell.setAttribute("aria-label", `Строка ${row + 1}, столбец ${column + 1}: пусто`);
            cell.dataset.row = row;
            cell.dataset.column = column;
            rowElement.append(cell);
            cells.push(cell);
        }

        board.append(rowElement);
    }

    return { board, cells };
}

function createLeaderboard() {
    const dialog = createElement("dialog", "dialog leaderboard");
    dialog.id = "leaderboard-dialog";
    dialog.setAttribute("aria-labelledby", "leaderboard-title");

    const title = createElement("h2", "dialog__title", "Таблица рекордов");
    title.id = "leaderboard-title";

    const table = createElement("table", "leaderboard__table");
    const caption = createElement("caption", "leaderboard__caption", "10 лучших результатов в этом браузере");
    const head = createElement("thead");
    const row = createElement("tr");

    for (const text of ["Место", "Имя", "Очки", "Дата"]) {
        const heading = createElement("th", "", text);
        heading.scope = "col";
        row.append(heading);
    }

    head.append(row);
    const body = createElement("tbody");
    body.id = "leaderboard-body";
    table.append(caption, head, body);

    const empty = createElement("p", "leaderboard__empty", "Пока нет сохранённых результатов.");
    const closeButton = createButton("Вернуться к игре", "button");
    closeButton.addEventListener("click", () => dialog.close());
    dialog.append(title, table, empty, closeButton);

    return { dialog, body, empty, closeButton };
}

function createGameOver() {
    const dialog = createElement("dialog", "dialog game-over");
    dialog.id = "game-over-dialog";
    dialog.setAttribute("aria-labelledby", "game-over-title");
    dialog.setAttribute("aria-describedby", "game-over-message");

    const title = createElement("h2", "dialog__title", "Игра окончена");
    title.id = "game-over-title";
    const message = createElement("p", "game-over__message", "Доступных ходов больше нет.");
    message.id = "game-over-message";
    message.setAttribute("aria-live", "polite");

    const score = createElement("p", "game-over__score");
    const scoreValue = createElement("span", "", "0");
    score.append("Ваш счёт: ", scoreValue);

    const form = createElement("form", "record-form");
    const label = createElement("label", "record-form__label", "Ваше имя");
    label.htmlFor = "player-name";
    const nameInput = createElement("input", "record-form__input");
    nameInput.id = "player-name";
    nameInput.name = "playerName";
    nameInput.type = "text";
    nameInput.autocomplete = "nickname";
    nameInput.maxLength = 30;
    nameInput.required = true;

    const saveButton = createButton("Сохранить результат", "button button--primary");
    saveButton.type = "submit";
    saveButton.disabled = true;
    form.append(label, nameInput, saveButton);

    const restartButton = createButton("Начать заново", "button");
    restartButton.disabled = true;
    dialog.append(title, message, score, form, restartButton);

    return { dialog, message, scoreValue, form, nameInput, saveButton, restartButton };
}

function createGameInterface() {
    const main = createElement("main", "game");
    const header = createElement("header", "game__header");
    const heading = createElement("h1", "game__title", "2048");
    const description = createElement("p", "game__description", "Соединяйте одинаковые плитки и набирайте очки.");

    const scorePanel = createElement("div", "score");
    const scoreLabel = createElement("span", "score__label", "Счёт");
    scoreLabel.id = "score-label";
    const scoreValue = createElement("output", "score__value", "0");
    scoreValue.id = "score";
    scoreValue.setAttribute("aria-labelledby", "score-label");
    scoreValue.setAttribute("aria-live", "polite");
    scoreValue.setAttribute("aria-atomic", "true");
    scorePanel.append(scoreLabel, scoreValue);
    header.append(heading, description, scorePanel);

    const toolbar = createElement("div", "game__toolbar");
    toolbar.setAttribute("role", "group");
    toolbar.setAttribute("aria-label", "Действия с игрой");
    const newGameButton = createButton("Новая игра", "button button--primary");
    const undoButton = createButton("Отменить ход", "button");
    const leaderboardButton = createButton("Рекорды", "button");
    // Игровые действия станут доступны после подключения логики.
    newGameButton.disabled = true;
    undoButton.disabled = true;
    leaderboardButton.setAttribute("aria-haspopup", "dialog");
    leaderboardButton.setAttribute("aria-controls", "leaderboard-dialog");
    toolbar.append(newGameButton, undoButton, leaderboardButton);

    const { board, cells } = createBoard();
    const help = createElement("p", "game__help", "Управление на компьютере — стрелками на клавиатуре.");
    help.id = "game-help";
    const leaderboard = createLeaderboard();
    const gameOver = createGameOver();
    leaderboardButton.addEventListener("click", () => leaderboard.dialog.showModal());

    main.append(header, toolbar, board, help);
    document.body.append(main, leaderboard.dialog, gameOver.dialog);

    return { main, board, cells, scoreValue, newGameButton, undoButton, leaderboardButton, leaderboard, gameOver };
}

const gameUI = createGameInterface();

function renderGameState(state) {
    gameUI.scoreValue.textContent = state.score;

    gameUI.cells.forEach(cell => {
        const row = Number(cell.dataset.row);
        const column = Number(cell.dataset.column);
        const value = state.board[row][column];
        cell.dataset.value = value;
        cell.textContent = value === 0 ? "" : value;
        cell.setAttribute("aria-label", `Строка ${row + 1}, столбец ${column + 1}: ${value || "пусто"}`);
    });
}

let gameState = GameLogic.createInitialState();
renderGameState(gameState);
