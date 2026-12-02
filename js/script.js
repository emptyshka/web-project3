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
    const recordsButton = createButton("Таблица рекордов", "button");
    recordsButton.setAttribute("aria-haspopup", "dialog");
    recordsButton.addEventListener("click", () => openLeaderboard());
    dialog.append(title, message, score, form, restartButton, recordsButton);

    return { dialog, message, scoreValue, form, nameInput, saveButton, restartButton };
}

function createMobileControls() {
    const controls = createElement("div", "mobile-controls");
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", "Направление движения плиток");
    const buttons = [];

    for (const [direction, label] of [["up", "Вверх"], ["left", "Влево"], ["down", "Вниз"], ["right", "Вправо"]]) {
        const button = createButton(label, `button mobile-controls__button mobile-controls__button--${direction}`);
        button.dataset.direction = direction;
        controls.append(button);
        buttons.push(button);
    }

    return { controls, buttons };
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
    const help = createElement("p", "game__help");
    help.id = "game-help";
    help.append(
        createElement("span", "game__help-desktop", "Управление на компьютере — стрелками на клавиатуре."),
        createElement("span", "game__help-mobile", "Нажимайте кнопки направлений под игровым полем.")
    );
    const mobile = createMobileControls();
    const leaderboard = createLeaderboard();
    const gameOver = createGameOver();
    leaderboardButton.addEventListener("click", () => openLeaderboard());

    const storageNotice = createElement("p", "game__help");
    storageNotice.setAttribute("role", "status");
    storageNotice.hidden = true;
    main.append(header, toolbar, board, mobile.controls, help, storageNotice);
    document.body.append(main, leaderboard.dialog, gameOver.dialog);

    return { main, board, cells, scoreValue, newGameButton, undoButton, leaderboardButton, leaderboard, gameOver, mobile, storageNotice };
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

const savedSession = GameStorage.loadSession();
let gameState = savedSession.session ? savedSession.session.current : GameLogic.createInitialState();
let previousState = savedSession.session ? savedSession.session.previous : null;
let isGameOver = savedSession.session ? savedSession.session.isGameOver : false;
let isAnimating = false;
let sessionId = savedSession.session?.sessionId || GameStorage.createSessionId();
let recordSaved = Boolean(savedSession.session?.recordSaved)
    || (isGameOver && GameStorage.loadRecords().records.some(record => record.id === sessionId));
renderGameState(gameState);

function saveGameSession() {
    const saved = GameStorage.saveSession({ version: 1, current: gameState, previous: previousState, isGameOver, sessionId, recordSaved });
    gameUI.storageNotice.hidden = saved;

    if (!saved) {
        gameUI.storageNotice.textContent = "Сохранение недоступно. Игра продолжится в этой вкладке, но может потеряться после её закрытия.";
    }
}

function isGameInputBlocked() {
    return isAnimating || isGameOver || gameUI.leaderboard.dialog.open || gameUI.gameOver.dialog.open;
}

function updateControls() {
    const blocked = isGameInputBlocked();
    gameUI.mobile.controls.hidden = isGameOver || gameUI.leaderboard.dialog.open || gameUI.gameOver.dialog.open;
    gameUI.board.setAttribute("aria-busy", String(isAnimating));
    gameUI.undoButton.disabled = blocked || previousState === null;
    gameUI.newGameButton.disabled = isAnimating || gameUI.leaderboard.dialog.open || gameUI.gameOver.dialog.open;
    gameUI.leaderboardButton.disabled = isAnimating;

    for (const button of gameUI.mobile.buttons) {
        button.disabled = blocked;
    }
}

function openLeaderboard() {
    const loaded = GameStorage.loadRecords();
    gameUI.leaderboard.body.replaceChildren();

    loaded.records.forEach((record, index) => {
        const row = createElement("tr");
        const date = new Intl.DateTimeFormat("ru-RU", {
            day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit"
        }).format(new Date(record.date));

        for (const value of [index + 1, record.name, record.score, date]) {
            row.append(createElement("td", "", value));
        }

        gameUI.leaderboard.body.append(row);
    });

    gameUI.leaderboard.empty.hidden = loaded.records.length > 0;
    gameUI.leaderboard.empty.textContent = loaded.status === "invalid"
        ? "Не удалось прочитать таблицу рекордов: сохранённые данные повреждены."
        : loaded.status === "unavailable" ? "Хранилище рекордов недоступно." : "Пока нет сохранённых результатов.";

    if (!gameUI.leaderboard.dialog.open) {
        gameUI.leaderboard.dialog.showModal();
    }
}

function updateRecordForm() {
    gameUI.gameOver.form.hidden = recordSaved;
    gameUI.gameOver.saveButton.disabled = !isGameOver || recordSaved;
    gameUI.gameOver.message.textContent = recordSaved ? "Ваш рекорд сохранен." : "Доступных ходов больше нет.";
}

function submitRecord(event) {
    event.preventDefault();

    if (!isGameOver || recordSaved) {
        return;
    }

    const name = gameUI.gameOver.nameInput.value.trim();

    if (!name) {
        gameUI.gameOver.nameInput.setCustomValidity("Введите имя, а не только пробелы.");
        gameUI.gameOver.nameInput.reportValidity();
        return;
    }

    const result = GameStorage.saveRecord({ id: sessionId, name, score: gameState.score, date: new Date().toISOString() });

    if (!result.ok) {
        gameUI.gameOver.message.textContent = result.status === "invalid"
            ? "Не удалось сохранить результат: таблица рекордов повреждена."
            : "Не удалось сохранить результат. Проверьте доступность хранилища и повторите попытку.";
        return;
    }

    recordSaved = true;
    updateRecordForm();
    saveGameSession();
}

function finishGameIfNeeded() {
    if (GameLogic.hasMoves(gameState.board)) {
        return;
    }

    isGameOver = true;
    previousState = null;
    gameUI.gameOver.scoreValue.textContent = gameState.score;
    updateRecordForm();

    if (!gameUI.gameOver.dialog.open) {
        gameUI.gameOver.dialog.showModal();
    }

    updateControls();
}

function startNewGame() {
    if (isAnimating) {
        return;
    }

    gameState = GameLogic.createInitialState();
    previousState = null;
    isGameOver = false;
    sessionId = GameStorage.createSessionId();
    recordSaved = false;
    gameUI.leaderboard.dialog.close();
    gameUI.gameOver.dialog.close();
    gameUI.gameOver.form.reset();
    gameUI.gameOver.nameInput.setCustomValidity("");
    gameUI.gameOver.form.hidden = false;
    gameUI.gameOver.message.textContent = "Доступных ходов больше нет.";
    gameUI.gameOver.scoreValue.textContent = "0";
    updateRecordForm();
    renderGameState(gameState);
    updateControls();
    saveGameSession();
    gameUI.board.focus({ preventScroll: true });
}

function undoMove() {
    if (previousState === null || isGameInputBlocked()) {
        return false;
    }

    gameState = previousState;
    previousState = null;
    renderGameState(gameState);
    updateControls();
    saveGameSession();
    gameUI.board.focus({ preventScroll: true });
    return true;
}

async function playMove(direction) {
    if (isGameInputBlocked()) {
        return false;
    }

    const result = GameLogic.applyMove(gameState, direction);

    if (!result.changed) {
        finishGameIfNeeded();
        saveGameSession();
        return false;
    }

    previousState = gameState;
    gameState = result.state;
    isGameOver = !GameLogic.hasMoves(gameState.board);

    if (isGameOver) {
        previousState = null;
    }

    isAnimating = true;
    updateControls();
    saveGameSession();

    try {
        await GameAnimations.play(gameUI, result, () => renderGameState(gameState));
    } finally {
        isAnimating = false;
        renderGameState(gameState);
        finishGameIfNeeded();
        updateControls();
    }

    return true;
}

const keyDirections = new Map([
    ["ArrowUp", "up"],
    ["ArrowLeft", "left"],
    ["ArrowDown", "down"],
    ["ArrowRight", "right"]
]);

document.addEventListener("keydown", event => {
    const direction = keyDirections.get(event.key);
    const target = event.target;
    const isEditing = target instanceof Element && (target.isContentEditable || target.closest("input, textarea, select"));

    if (!direction || event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || isEditing || (isGameInputBlocked() && !isAnimating)) {
        return;
    }

    event.preventDefault();
    playMove(direction);
});

for (const button of gameUI.mobile.buttons) {
    button.addEventListener("click", () => playMove(button.dataset.direction));
}

gameUI.newGameButton.addEventListener("click", startNewGame);
gameUI.undoButton.addEventListener("click", undoMove);
gameUI.gameOver.restartButton.disabled = false;
gameUI.gameOver.restartButton.addEventListener("click", startNewGame);
gameUI.gameOver.dialog.addEventListener("cancel", event => event.preventDefault());
gameUI.gameOver.form.addEventListener("submit", submitRecord);
gameUI.gameOver.nameInput.addEventListener("input", () => gameUI.gameOver.nameInput.setCustomValidity(""));

// Оба диалога блокируют управление независимо от способа открытия и закрытия.
const dialogObserver = new MutationObserver(updateControls);

for (const dialog of [gameUI.leaderboard.dialog, gameUI.gameOver.dialog]) {
    dialogObserver.observe(dialog, { attributes: true, attributeFilter: ["open"] });
}

finishGameIfNeeded();
updateControls();

if (savedSession.status === "missing" || savedSession.status === "loaded") {
    saveGameSession();
} else if (savedSession.status === "invalid" || savedSession.status === "unavailable") {
    gameUI.storageNotice.hidden = false;
    gameUI.storageNotice.textContent = savedSession.status === "invalid"
        ? "Сохранённая игра повреждена. Начата новая игра."
        : "Сохранение недоступно. Игра продолжится в этой вкладке, но может потеряться после её закрытия.";
}
