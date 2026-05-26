const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

let audioCtx = null;

function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
}

function playSound(type) {
    if (!audioCtx) return;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    const now = audioCtx.currentTime;

    if (type === 'orb') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.1);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
    } 
    else if (type === 'multiplier') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.setValueAtTime(880, now + 0.08);
        osc.frequency.setValueAtTime(1174.66, now + 0.16);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
    } 
    else if (type === 'decoy') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.linearRampToValueAtTime(40, now + 0.4);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
        osc.start(now);
        osc.stop(now + 0.4);
    } 
    else if (type === 'gameover') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(100, now);
        osc.frequency.linearRampToValueAtTime(10, now + 0.8);
        gain.gain.setValueAtTime(0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.8);
        osc.start(now);
        osc.stop(now + 0.8);
    }
}

let score = 0;
let gameSpeed = 1;
let isGameOver = false;

let scoreMultiplier = 1;
let multiplierTimer = 0;
let decoy = null;

const player = {
    x: canvas.width / 4,
    y: canvas.height / 2,
    radius: 15,
    speed: 6
};

let orbs = [];
let mines = [];
let catalysts = [];

const keys = {
    ArrowUp: false, ArrowDown: false, ArrowLeft: false, ArrowRight: false,
    w: false, s: false, a: false, d: false
};

window.addEventListener('keydown', (e) => {
    initAudio();

    if (isGameOver && (e.key === 'r' || e.key === 'R')) {
        resetGame();
        return;
    }

    if (e.key in keys) keys[e.key] = true;

    if ((e.key === ' ' || e.key === 'Spacebar') && !isGameOver) {
        if (!decoy && score >= 15) {
            score -= 15;
            playSound('decoy');

            decoy = {
                x: player.x - 20,
                y: player.y,
                radius: 40,
                life: 180
            };
        }
    }
});

window.addEventListener('keyup', (e) => {
    if (e.key in keys) keys[e.key] = false;
});

function resetGame() {
    score = 0;
    gameSpeed = 1;
    scoreMultiplier = 1;
    multiplierTimer = 0;
    decoy = null;
    orbs = [];
    mines = [];
    catalysts = [];
    player.x = canvas.width / 4;
    player.y = canvas.height / 2;
    isGameOver = false;
    gameLoop();
}

function spawnObjects() {
    if (Math.random() < 0.02) {
        orbs.push({ x: canvas.width, y: Math.random() * canvas.height, size: 10 });
    }

    if (Math.random() < 0.015 * gameSpeed) {
        mines.push({ x: canvas.width, y: Math.random() * canvas.height, size: 18, angle: 0 });
    }

    if (Math.random() < 0.004) {
        catalysts.push({ x: canvas.width, y: Math.random() * canvas.height, size: 12, pulse: 0 });
    }
}

function gameLoop() {
    if (isGameOver) {
        drawGameOverScreen();
        return;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    spawnObjects();
    updateGeometry();
    rasterizeGraphics();

    requestAnimationFrame(gameLoop);
}

// Geometry stage
function updateGeometry() {
    if (keys.ArrowUp || keys.w) player.y -= player.speed;
    if (keys.ArrowDown || keys.s) player.y += player.speed;
    if (keys.ArrowLeft || keys.a) player.x -= player.speed;
    if (keys.ArrowRight || keys.d) player.x += player.speed;

    player.x = Math.max(player.radius, Math.min(canvas.width - player.radius, player.x));
    player.y = Math.max(player.radius, Math.min(canvas.height - player.radius, player.y));

    if (multiplierTimer > 0) {
        multiplierTimer--;

        if (multiplierTimer === 0) scoreMultiplier = 1;
    }

    if (decoy) {
        decoy.life--;
        decoy.x -= 1;

        if (decoy.life <= 0) decoy = null;
    }

    for (let i = orbs.length - 1; i >= 0; i--) {
        orbs[i].x -= 3 * gameSpeed;

        let dist = Math.hypot(player.x - orbs[i].x, player.y - orbs[i].y);

        if (dist < player.radius + orbs[i].size) {
            orbs.splice(i, 1);
            playSound('orb');
            score += Math.floor(10 * scoreMultiplier);
            gameSpeed += 0.02;
        } 
        else if (orbs[i].x < -20) {
            orbs.splice(i, 1);
        }
    }

    for (let i = mines.length - 1; i >= 0; i--) {
        mines[i].angle += 0.04;

        if (decoy) {
            let distToDecoy = Math.hypot(decoy.x - mines[i].x, decoy.y - mines[i].y);

            if (distToDecoy < 200) {
                let dy = decoy.y - mines[i].y;
                mines[i].y += (dy / distToDecoy) * 2;
            }
        }

        mines[i].x -= 4 * gameSpeed;

        let distToPlayer = Math.hypot(player.x - mines[i].x, player.y - mines[i].y);

        if (distToPlayer < player.radius + mines[i].size) {
            playSound('gameover');
            isGameOver = true;
        } 
        else if (mines[i].x < -20) {
            mines.splice(i, 1);
        }
    }

    for (let i = catalysts.length - 1; i >= 0; i--) {
        catalysts[i].x -= 2.5 * gameSpeed;
        catalysts[i].pulse += 0.1;

        let dist = Math.hypot(player.x - catalysts[i].x, player.y - catalysts[i].y);

        if (dist < player.radius + catalysts[i].size) {
            catalysts.splice(i, 1);
            playSound('multiplier');
            scoreMultiplier = 2;
            multiplierTimer = 300;
        } 
        else if (catalysts[i].x < -20) {
            catalysts.splice(i, 1);
        }
    }
}

// Rasterization stage
function rasterizeGraphics() {
    if (decoy) {
        ctx.save();
        ctx.beginPath();

        ctx.arc(
            decoy.x,
            decoy.y,
            decoy.radius + Math.sin(decoy.life * 0.1) * 5,
            0,
            Math.PI * 2
        );

        let alpha = decoy.life / 180;

        ctx.fillStyle = `rgba(111, 255, 233, ${alpha * 0.4})`;
        ctx.shadowBlur = 25;
        ctx.shadowColor = '#6fffe9';

        ctx.fill();
        ctx.restore();
    }

    orbs.forEach(orb => {
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, orb.size, 0, Math.PI * 2);
        ctx.fillStyle = '#6fffe9';
        ctx.fill();
    });

    catalysts.forEach(cat => {
        ctx.save();
        ctx.beginPath();

        let dynamicSize = cat.size + Math.sin(cat.pulse) * 2;

        ctx.moveTo(cat.x, cat.y - dynamicSize);
        ctx.lineTo(cat.x + dynamicSize, cat.y);
        ctx.lineTo(cat.x, cat.y + dynamicSize);
        ctx.lineTo(cat.x - dynamicSize, cat.y);

        ctx.closePath();

        ctx.fillStyle = '#ffd700';
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#ffd700';

        ctx.fill();
        ctx.restore();
    });

    mines.forEach(mine => {
        ctx.save();

        ctx.translate(mine.x, mine.y);
        ctx.rotate(mine.angle);

        ctx.fillStyle = '#ff6363';
        ctx.fillRect(-mine.size / 2, -mine.size / 2, mine.size, mine.size);

        ctx.strokeStyle = '#ff0000';
        ctx.lineWidth = 2;

        ctx.stroke();
        ctx.restore();
    });

    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);

    ctx.fillStyle = '#5bc0be';
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;

    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px sans-serif';

    ctx.fillText('Score: ' + Math.max(0, score), 20, 35);

    if (scoreMultiplier > 1) {
        ctx.fillStyle = '#ffd700';
        ctx.fillText(`2x Score Multiplier! (${Math.ceil(multiplierTimer / 60)}s)`, 20, 65);
    }

    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.font = '14px sans-serif';

    ctx.fillText(
        'SPACEBAR: Drop Decoy (Costs 15 pts) | Movement: WASD / Arrows',
        20,
        canvas.height - 20
    );
}

function drawGameOverScreen() {
    ctx.fillStyle = 'rgba(11, 19, 43, 0.85)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#ff6363';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';

    ctx.fillText(
        'CRITICAL HULL FAILURE',
        canvas.width / 2,
        canvas.height / 2 - 30
    );

    ctx.fillStyle = '#ffffff';
    ctx.font = '24px sans-serif';

    ctx.fillText(
        'Final Score: ' + Math.max(0, score),
        canvas.width / 2,
        canvas.height / 2 + 15
    );

    ctx.fillStyle = '#6fffe9';
    ctx.font = 'bold 18px sans-serif';

    ctx.fillText(
        "Press 'R' to Restart and Submerge Again",
        canvas.width / 2,
        canvas.height / 2 + 70
    );

    ctx.textAlign = 'left';
}

gameLoop();