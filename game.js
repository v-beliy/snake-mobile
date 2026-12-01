const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const statusLabel = document.getElementById('statusLabel');
const menuOverlay = document.getElementById('menuOverlay');
const menuTitle = document.getElementById('menuTitle');
const menuSubtitle = document.getElementById('menuSubtitle');
const highScoreText = document.getElementById('highScoreText');
const pauseBtn = document.getElementById('pauseBtn');

const width = 600;
const height = 600;
const tileSize = 25;

let snake = [];
let obstacles = [];
let apple = { x: 100, y: 100 };

const GameState = {
    MENU: 'MENU',
    LEVEL_TRANSITION: 'LEVEL_TRANSITION',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    GAME_OVER: 'GAME_OVER',
    WIN: 'WIN'
};

let state = GameState.MENU;
let direction = 'R';
let score = 0;
let level = 1;
let gameMode = '';
let canTurn = true;
let timer = null;

// Loading saved records from the browser's memory
let highScores = JSON.parse(localStorage.getItem('snakeHighScores')) || {
    easy: 0,
    hard: 0,
    extraHard: 0
};

function saveHighScore() {
    if (score > highScores[gameMode]) {
        highScores[gameMode] = score;
        localStorage.setItem('snakeHighScores', JSON.stringify(highScores));
    }
}

function updateHighScoreDisplay() {
    highScoreText.textContent = `Best: Easy ${highScores.easy} | Hard ${highScores.hard} | Extra ${highScores.extraHard}`;
}
updateHighScoreDisplay();

// Vibration (works on Android, safely ignored on iOS/PC)
function vibrate(pattern) {
    if (navigator.vibrate) {
        navigator.vibrate(pattern);
    }
}

function randomInt(max) {
    return Math.floor(Math.random() * max);
}

function samePoint(a, b) {
    return a.x === b.x && a.y === b.y;
}

function hasPoint(list, point) {
    return list.some(item => samePoint(item, point));
}

function updateStatus() {
    let applesLeft = 5 - (score % 5);
    if (score <= 20) {
        statusLabel.textContent = `Level: ${level} | Score: ${score} | Apples: ${applesLeft}`;
    } else if (score > 20 && score <= 24) {
        statusLabel.textContent = `Level: MAX | Score: ${score} | Apples: ${applesLeft}`;
    } else if (score === 25) {
        statusLabel.textContent = `Level: MAX | Score: ${score} | YOU WIN!`;
    }
}

function resetSnake(length) {
    snake = [];
    for (let i = 0; i < length; i++) {
        snake.push({ x: 300, y: 300 });
    }
    direction = 'R';
    canTurn = true;
}

function spawnApple() {
    while (true) {
        let randomX = (randomInt((width / tileSize) - 2) + 1) * tileSize;
        let randomY = (randomInt((height / tileSize) - 2) + 1) * tileSize;
        apple = { x: randomX, y: randomY };

        if (!hasPoint(snake, apple) && !hasPoint(obstacles, apple)) {
            break;
        }
    }
}

function spawnObstacles(count) {
    obstacles = [];
    if (gameMode !== 'extraHard') return;

    for (let i = 0; i < count; i++) {
        let shapeSize = randomInt(5) + 4; // Wall length from 4 to 8 cells
        let current = null;

        while (true) {
            let randomX = (randomInt((width / tileSize) - 2) + 1) * tileSize;
            let randomY = (randomInt((height / tileSize) - 2) + 1) * tileSize;
            current = { x: randomX, y: randomY };

            if (!hasPoint(snake, current) && !samePoint(current, apple) && !hasPoint(obstacles, current) && randomY !== 300) {
                obstacles.push(current);
                break;
            }
        }

        // We choose the direction ONCE for the entire obstacle
        let dir = randomInt(4);

        for (let j = 1; j < shapeSize; j++) {
            if (Math.random() < 0.3) dir = randomInt(4); // 30% chance to turn at a 90° angle
            let next = { x: current.x, y: current.y };

            if (dir === 0) next.x += tileSize;
            else if (dir === 1) next.x -= tileSize;
            else if (dir === 2) next.y += tileSize;
            else if (dir === 3) next.y -= tileSize;

            if (
                next.x >= tileSize && next.x < width - tileSize &&
                next.y >= tileSize && next.y < height - tileSize &&
                !hasPoint(snake, next) && !samePoint(next, apple) &&
                !hasPoint(obstacles, next) && next.y !== 300
            ) {
                obstacles.push(next);
                current = next;
            } else {
                break; // If the wall hits the edge of the field or another obstacle, stop it.
            }
        }
    }
}

function getCurrentDelay() {
    return 150 - (level - 1) * 20;
}

function startLevelTransition() {
    clearInterval(timer);
    state = GameState.LEVEL_TRANSITION;
    pauseBtn.textContent = '⏸';
    draw();

    setTimeout(() => {
        if (state === GameState.LEVEL_TRANSITION) {
            state = GameState.PLAYING;
            timer = setInterval(gameLoop, getCurrentDelay());
            draw();
        }
    }, 1000);
}

function togglePause() {
    if (state === GameState.PLAYING) {
        clearInterval(timer);
        state = GameState.PAUSED;
        pauseBtn.textContent = '▶';
        draw();
    } else if (state === GameState.PAUSED) {
        state = GameState.PLAYING;
        pauseBtn.textContent = '⏸';
        timer = setInterval(gameLoop, getCurrentDelay());
        draw();
    }
}

// Autopause if the user minimizes the browser or switches applications
document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === GameState.PLAYING) {
        togglePause();
    }
});

function startMode(mode) {
    gameMode = mode;
    menuOverlay.style.display = 'none';
    startGame();
}

function startGame() {
    snake = [];
    obstacles = [];
    resetSnake(3);
    score = 0;
    level = 1;
    updateStatus();
    direction = 'R';
    if (gameMode === 'extraHard') {
        spawnObstacles(5);
    }
    spawnApple();
    startLevelTransition();
    canTurn = true;
}

function move() {
    let head = snake[0];
    let newHead = { x: head.x, y: head.y };

    if (direction === 'R') newHead.x += tileSize;
    else if (direction === 'L') newHead.x -= tileSize;
    else if (direction === 'U') newHead.y -= tileSize;
    else if (direction === 'D') newHead.y += tileSize;

    if (gameMode === 'easy' || gameMode === 'extraHard') {
        if (newHead.x < 0 && direction === 'L') newHead.x = width - tileSize;
        else if (newHead.x >= width && direction === 'R') newHead.x = 0;
        else if (newHead.y < 0 && direction === 'U') newHead.y = height - tileSize;
        else if (newHead.y >= height && direction === 'D') newHead.y = 0;
    }

    snake.unshift(newHead);
    canTurn = true;

    if (samePoint(newHead, apple)) {
        score++;
        vibrate(25); // Light vibration when eating an apple
        saveHighScore();

        if (score === 25) {
            state = GameState.WIN;
            clearInterval(timer);
            vibrate([50, 50, 100]);
            showEndScreen('-= You are WIN! =-', `With Score: ${score}`, '#00ff00');
        } else if (score % 5 === 0) {
            level++;
            resetSnake(snake.length);
            spawnObstacles(5);
            spawnApple();
            startLevelTransition();
        } else {
            spawnApple();
        }
        updateStatus();
    } else {
        snake.pop();
    }
}

function checkCollisions() {
    if (state !== GameState.PLAYING) return;
    let head = snake[0];

    if (head.x < 0 || head.x >= width || head.y < 0 || head.y >= height) {
        state = GameState.GAME_OVER;
    }
    if (hasPoint(obstacles, head)) {
        state = GameState.GAME_OVER;
    }
    for (let i = 1; i < snake.length; i++) {
        if (samePoint(head, snake[i])) {
            state = GameState.GAME_OVER;
        }
    }
    if (state === GameState.GAME_OVER) {
        clearInterval(timer);
        vibrate([100, 50, 100]); // Double vibration on collision
        saveHighScore();
        showEndScreen('GAME OVER', `Your Score: ${score}`, '#3b82f6');
    }
}

function showEndScreen(title, subtitle, color) {
    menuTitle.textContent = title;
    menuTitle.style.color = color;
    menuSubtitle.textContent = subtitle;
    updateHighScoreDisplay();
    menuOverlay.style.display = 'flex';
}

function gameLoop() {
    move();
    checkCollisions();
    draw();
}

function draw() {
    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = 'gray';
    for (let obst of obstacles) {
        ctx.fillRect(obst.x, obst.y, tileSize, tileSize);
    }

    ctx.fillStyle = 'red';
    ctx.beginPath();
    ctx.arc(apple.x + tileSize / 2, apple.y + tileSize / 2, tileSize / 2, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < snake.length; i++) {
        ctx.fillStyle = (i === 0) ? '#00ff00' : 'rgb(45, 180, 0)';
        ctx.fillRect(snake[i].x, snake[i].y, tileSize, tileSize);
    }

    if (state === GameState.LEVEL_TRANSITION) {
        ctx.fillStyle = 'yellow';
        ctx.font = 'bold 50px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(`Level ${level}`, width / 2, 300);
    } else if (state === GameState.PAUSED) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = 'white';
        ctx.font = 'bold 50px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('PAUSED', width / 2, 300);
    }
}

window.addEventListener('keydown', (e) => {
    if (e.key === 'p' || e.key === 'P' || e.key === ' ') {
        togglePause();
        return;
    }

    if (state === GameState.MENU || state === GameState.GAME_OVER || state === GameState.WIN) {
        if (e.key === '1') startMode('easy');
        else if (e.key === '2') startMode('hard');
        else if (e.key === '3') startMode('extraHard');
    } else if (state === GameState.PLAYING && canTurn) {
        if (e.key === 'ArrowLeft' && direction !== 'R') { direction = 'L'; canTurn = false; }
        else if (e.key === 'ArrowRight' && direction !== 'L') { direction = 'R'; canTurn = false; }
        else if (e.key === 'ArrowUp' && direction !== 'D') { direction = 'U'; canTurn = false; }
        else if (e.key === 'ArrowDown' && direction !== 'U') { direction = 'D'; canTurn = false; }
    }
});

let touchStartX = 0;
let touchStartY = 0;

canvas.addEventListener('touchstart', (e) => {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
}, { passive: true });

canvas.addEventListener('touchend', (e) => {
    if (state !== GameState.PLAYING || !canTurn) return;

    let dx = e.changedTouches[0].clientX - touchStartX;
    let dy = e.changedTouches[0].clientY - touchStartY;

    if (Math.abs(dx) < 30 && Math.abs(dy) < 30) return;

    if (Math.abs(dx) > Math.abs(dy)) {
        if (dx > 0 && direction !== 'L') { direction = 'R'; canTurn = false; }
        else if (dx < 0 && direction !== 'R') { direction = 'L'; canTurn = false; }
    } else {
        if (dy > 0 && direction !== 'U') { direction = 'D'; canTurn = false; }
        else if (dy < 0 && direction !== 'D') { direction = 'U'; canTurn = false; }
    }
}, { passive: true });
