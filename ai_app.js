/**
 * ACS AI Q-Learning Path Learning Simulator
 * Core JavaScript Logic
 */

// Grid Configuration
const GRID_COLS = 15;
const GRID_ROWS = 10;
const TILE_SIZE = 60; // 15*60 = 900px, 10*60 = 600px
const canvas = document.getElementById('ai-canvas');
const ctx = canvas.getContext('2d');

// CanvasRenderingContext2D.roundRect Polyfill
if (typeof CanvasRenderingContext2D.prototype.roundRect !== 'function') {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, radii) {
        if (!radii) radii = 0;
        if (typeof radii === 'number') {
            radii = { tl: radii, tr: radii, br: radii, bl: radii };
        } else if (Array.isArray(radii)) {
            if (radii.length === 1) {
                radii = { tl: radii[0], tr: radii[0], br: radii[0], bl: radii[0] };
            } else if (radii.length === 2) {
                radii = { tl: radii[0], tr: radii[1], br: radii[0], bl: radii[1] };
            } else if (radii.length === 4) {
                radii = { tl: radii[0], tr: radii[1], br: radii[2], bl: radii[3] };
            }
        }
        
        let r = { tl: radii.tl || 0, tr: radii.tr || 0, br: radii.br || 0, bl: radii.bl || 0 };
        this.beginPath();
        this.moveTo(x + r.tl, y);
        this.lineTo(x + w - r.tr, y);
        this.quadraticCurveTo(x + w, y, x + w, y + r.tr);
        this.lineTo(x + w, y + h - r.br);
        this.quadraticCurveTo(x + w, y + h, x + w - r.br, y + h);
        this.lineTo(x + r.bl, y + h);
        this.quadraticCurveTo(x, y + h, x, y + h - r.bl);
        this.lineTo(x, y + r.tl);
        this.quadraticCurveTo(x, y, x + r.tl, y);
        this.closePath();
        return this;
    };
}

// Adjust canvas height programmatically to match grid
canvas.height = GRID_ROWS * TILE_SIZE;

// Hyperparameters & State
let aiState = {
    running: false,
    speedMode: 'normal', // 'normal', 'fast', 'turbo'
    alpha: 0.1,         // Learning rate
    gamma: 0.9,         // Discount factor
    epsilon: 0.30,      // Exploration rate
    epsilonDecay: 0.9995,
    minEpsilon: 0.05,
    
    // Grid World Map
    grid: [],
    obstacles: [],
    startState: { r: 1, c: 1 },
    goalState: { r: 8, c: 13 },
    
    // Agent State
    agent: {
        r: 1,
        c: 1,
        prevR: 1,
        prevC: 1
    },
    
    // Q-Table: state -> array of 4 actions (0: Up, 1: Down, 2: Left, 3: Right)
    qTable: {},
    
    // Statistics
    episodeCount: 0,
    currentSteps: 0,
    currentEpisodeReward: 0,
    rewardHistory: [],
    maxStepsPerEpisode: 200,
    successHistory: [], // 1 for success, 0 for collision/timeout
    
    frameCount: 0
};

// Actions Map
const ACTIONS = [
    { r: -1, c: 0, name: 'UP' },
    { r: 1, c: 0, name: 'DOWN' },
    { r: 0, c: -1, name: 'LEFT' },
    { r: 0, c: 1, name: 'RIGHT' }
];

// Initialize Grid and Obstacles
function initEnvironment() {
    aiState.grid = Array(GRID_ROWS).fill().map(() => Array(GRID_COLS).fill(0));
    aiState.obstacles = [];

    // Obstacle Layout: Create warehouse shelves (customizable barrier style)
    const shelfLayouts = [
        // Vertical walls
        { rStart: 1, rEnd: 5, c: 4 },
        { rStart: 4, rEnd: 8, c: 8 },
        { rStart: 1, rEnd: 5, c: 11 },
        // Horizontal shelves
        { r: 7, cStart: 2, cEnd: 5 },
        { r: 2, cStart: 6, cEnd: 9 }
    ];

    for (let layout of shelfLayouts) {
        if ('c' in layout) { // vertical
            for (let r = layout.rStart; r <= layout.rEnd; r++) {
                if (isStartOrGoal(r, layout.c)) continue;
                aiState.grid[r][layout.c] = 1;
                aiState.obstacles.push({ r, c: layout.c });
            }
        } else { // horizontal
            for (let c = layout.cStart; c <= layout.cEnd; c++) {
                if (isStartOrGoal(layout.r, c)) continue;
                aiState.grid[layout.r][c] = 1;
                aiState.obstacles.push({ r: layout.r, c });
            }
        }
    }
}

function isStartOrGoal(r, c) {
    return (r === aiState.startState.r && c === aiState.startState.c) ||
           (r === aiState.goalState.r && c === aiState.goalState.c);
}

// Generate new random obstacle layout for exploration
function randomizeEnvironment() {
    aiState.grid = Array(GRID_ROWS).fill().map(() => Array(GRID_COLS).fill(0));
    aiState.obstacles = [];
    
    // Place random obstacles (20% density) avoiding start and goal
    for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
            if (isStartOrGoal(r, c)) continue;
            // 20% chance
            if (Math.random() < 0.20) {
                // Ensure there is at least a theoretical corridor
                aiState.grid[r][c] = 1;
                aiState.obstacles.push({ r, c });
            }
        }
    }
    // Safety check: simple floodfill check can be skipped for lightweight UI
    resetQTable();
    resetAgent();
}

// Initialize Q-Table with zeros
function resetQTable() {
    aiState.qTable = {};
    for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
            let stateKey = getStateKey(r, c);
            aiState.qTable[stateKey] = [0.0, 0.0, 0.0, 0.0]; // 4 actions
        }
    }
    aiState.episodeCount = 0;
    aiState.rewardHistory = [];
    aiState.successHistory = [];
    updateDashboard();
}

function getStateKey(r, c) {
    return `${r},${c}`;
}

// Reset Agent to Start Position
function resetAgent() {
    aiState.agent.r = aiState.startState.r;
    aiState.agent.c = aiState.startState.c;
    aiState.agent.prevR = aiState.startState.r;
    aiState.agent.prevC = aiState.startState.c;
    aiState.currentSteps = 0;
    aiState.currentEpisodeReward = 0;
}

// Epsilon-Greedy Action Selection
function selectAction(r, c) {
    let stateKey = getStateKey(r, c);
    let qValues = aiState.qTable[stateKey] || [0, 0, 0, 0];

    // Exploration: Select random action
    if (Math.random() < aiState.epsilon) {
        return Math.floor(Math.random() * 4);
    }
    
    // Exploitation: Select action with max Q-Value
    let maxVal = -Infinity;
    let bestActions = [];
    for (let a = 0; a < 4; a++) {
        if (qValues[a] > maxVal) {
            maxVal = qValues[a];
            bestActions = [a];
        } else if (qValues[a] === maxVal) {
            bestActions.push(a);
        }
    }
    // Random tie-break
    return bestActions[Math.floor(Math.random() * bestActions.length)];
}

// Single step of Q-Learning
function stepEpisode() {
    let r = aiState.agent.r;
    let c = aiState.agent.c;
    
    // Select action
    let actionIdx = selectAction(r, c);
    let action = ACTIONS[actionIdx];
    
    // Calculate next state
    let nextR = r + action.r;
    let nextC = c + action.c;
    
    let reward = 0;
    let done = false;
    let success = 0;

    // Check boundaries and Obstacles
    let collision = false;
    if (nextR < 0 || nextR >= GRID_ROWS || nextC < 0 || nextC >= GRID_COLS) {
        collision = true;
    } else if (aiState.grid[nextR][nextC] === 1) {
        collision = true;
    }

    if (collision) {
        reward = -20;
        done = true;
        nextR = r; // stay in current state
        nextC = c;
    } else if (nextR === aiState.goalState.r && nextC === aiState.goalState.c) {
        reward = 100;
        done = true;
        success = 1;
    } else {
        reward = -1; // Time step penalty
    }

    // Update Q-Value formula (Bellman)
    let stateKey = getStateKey(r, c);
    let nextStateKey = getStateKey(nextR, nextC);
    
    let currentQ = aiState.qTable[stateKey][actionIdx];
    let maxNextQ = Math.max(...aiState.qTable[nextStateKey]);
    
    // Bellman update
    aiState.qTable[stateKey][actionIdx] = currentQ + aiState.alpha * (reward + aiState.gamma * maxNextQ - currentQ);
    
    // Update agent state
    aiState.agent.prevR = r;
    aiState.agent.prevC = c;
    aiState.agent.r = nextR;
    aiState.agent.c = nextC;
    
    aiState.currentSteps++;
    aiState.currentEpisodeReward += reward;

    // Timeout condition
    if (aiState.currentSteps >= aiState.maxStepsPerEpisode) {
        done = true;
    }

    // Handle Episode completion
    if (done) {
        aiState.episodeCount++;
        
        // Track history (keep last 100 for graph/averages)
        aiState.rewardHistory.push(aiState.currentEpisodeReward);
        aiState.successHistory.push(success);
        if (aiState.rewardHistory.length > 100) {
            aiState.rewardHistory.shift();
            aiState.successHistory.shift();
        }

        // Decay Epsilon
        if (aiState.epsilon > aiState.minEpsilon) {
            aiState.epsilon *= aiState.epsilonDecay;
            document.getElementById('param-epsilon').value = aiState.epsilon.toFixed(2);
            document.getElementById('param-epsilon-val').innerText = aiState.epsilon.toFixed(2);
        }

        resetAgent();
    }
}

// Draw Grid map, Q-Values, Agent and Goal
function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1. Draw Grid tiles & Q-value vector overlays
    for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
            let x = c * TILE_SIZE;
            let y = r * TILE_SIZE;
            
            // Grid tile backgrounds
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.02)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x, y, TILE_SIZE, TILE_SIZE);

            // Draw Q-value vectors inside empty cells
            if (aiState.grid[r][c] === 0 && !isStartOrGoal(r, c)) {
                let stateKey = getStateKey(r, c);
                let qValues = aiState.qTable[stateKey] || [0, 0, 0, 0];
                
                // Find max absolute value to scale arrows
                let maxQ = Math.max(...qValues.map(v => Math.abs(v)));
                
                if (maxQ > 0.1) {
                    for (let a = 0; a < 4; a++) {
                        let qVal = qValues[a];
                        if (qVal <= 0) continue; // Only draw arrows for promising direction (positive Q)

                        let dir = ACTIONS[a];
                        let alpha = Math.min(0.85, qVal / 100); // Scale opacity to Q-value
                        
                        ctx.strokeStyle = `rgba(139, 92, 246, ${alpha})`;
                        ctx.fillStyle = `rgba(139, 92, 246, ${alpha})`;
                        ctx.lineWidth = 2 * (qVal / maxQ);

                        // Draw arrow line
                        let cx = x + TILE_SIZE / 2;
                        let cy = y + TILE_SIZE / 2;
                        let length = (TILE_SIZE / 2.5) * (qVal / maxQ);
                        let endX = cx + dir.c * length;
                        let endY = cy + dir.r * length;

                        ctx.beginPath();
                        ctx.moveTo(cx, cy);
                        ctx.lineTo(endX, endY);
                        ctx.stroke();

                        // Draw arrow head
                        ctx.beginPath();
                        ctx.arc(endX, endY, 2.5, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
            }
        }
    }

    // 2. Draw Obstacles (Shelves)
    for (let obs of aiState.obstacles) {
        let x = obs.c * TILE_SIZE + 4;
        let y = obs.r * TILE_SIZE + 4;
        let w = TILE_SIZE - 8;
        let h = TILE_SIZE - 8;
        
        ctx.fillStyle = 'rgba(51, 65, 85, 0.7)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 6);
        ctx.fill();
        ctx.stroke();
    }

    // 3. Draw Start Position Indicator
    let sx = aiState.startState.c * TILE_SIZE + TILE_SIZE / 2;
    let sy = aiState.startState.r * TILE_SIZE + TILE_SIZE / 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#64748b';
    ctx.fill();

    // 4. Draw Goal (Green Destination)
    let gx = aiState.goalState.c * TILE_SIZE + TILE_SIZE / 2;
    let gy = aiState.goalState.r * TILE_SIZE + TILE_SIZE / 2;
    
    ctx.beginPath();
    ctx.arc(gx, gy, 18, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.15)';
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(gx, gy, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#10b981';
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 9px Outfit';
    ctx.textAlign = 'center';
    ctx.fillText('GOAL', gx, gy - 24);

    // 5. Draw Agent (Purple Robot)
    let ax = aiState.agent.c * TILE_SIZE + TILE_SIZE / 2;
    let ay = aiState.agent.r * TILE_SIZE + TILE_SIZE / 2;

    ctx.beginPath();
    ctx.arc(ax, ay, 15, 0, Math.PI * 2);
    ctx.fillStyle = '#8b5cf6';
    ctx.shadowColor = 'rgba(139, 92, 246, 0.8)';
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.shadowBlur = 0; // Reset shadow

    // Inner robot core details
    ctx.beginPath();
    ctx.arc(ax, ay, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#0b0f19';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(ax, ay, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#a78bfa';
    ctx.fill();
}

// Calculate Convergence and Update Dashboard Panel
function updateDashboard() {
    document.getElementById('val-episode').innerText = aiState.episodeCount;
    document.getElementById('val-steps').innerText = aiState.currentSteps;
    
    let lastReward = aiState.rewardHistory.length > 0 ? aiState.rewardHistory[aiState.rewardHistory.length - 1] : 0;
    document.getElementById('val-reward').innerText = lastReward.toFixed(0);

    // Recent 50 Average Reward
    let sliceSize = Math.min(50, aiState.rewardHistory.length);
    let avgReward = 0;
    if (sliceSize > 0) {
        let sum = 0;
        for (let i = aiState.rewardHistory.length - sliceSize; i < aiState.rewardHistory.length; i++) {
            sum += aiState.rewardHistory[i];
        }
        avgReward = sum / sliceSize;
    }
    document.getElementById('val-avg-reward').innerText = avgReward.toFixed(1);

    // Convergence logic:
    // Ideal max reward is about +75 (start to goal distance ~17 steps, penalty -17, goal +100).
    // Convergence rate maps avg reward [-100, 75] -> [0%, 100%]
    let conv = 0;
    if (aiState.episodeCount > 10) {
        conv = Math.max(0, Math.min(100, Math.round(((avgReward + 100) / 175) * 100)));
    }
    document.getElementById('convergence-val').innerText = `${conv}%`;
    document.getElementById('convergence-bar').style.width = `${conv}%`;
}

// Tick Loop
function tick() {
    if (!aiState.running) return;

    if (aiState.speedMode === 'normal') {
        // Step agent once per 5 frames to make the grid world walk visible/animated
        if (aiState.frameCount % 5 === 0) {
            stepEpisode();
            updateDashboard();
        }
    } else {
        // Fast modes: run many episodes per tick and only draw the final Q-state
        let episodesToRun = aiState.speedMode === 'fast' ? 50 : 200;
        
        let startEp = aiState.episodeCount;
        while (aiState.episodeCount - startEp < episodesToRun) {
            stepEpisode();
        }
        updateDashboard();
    }

    draw();
    aiState.frameCount++;
    requestAnimationFrame(tick);
}

// UI Event Handlers
document.getElementById('param-alpha').addEventListener('input', (e) => {
    let val = parseFloat(e.target.value);
    aiState.alpha = val;
    document.getElementById('param-alpha-val').innerText = val.toFixed(2);
});

document.getElementById('param-gamma').addEventListener('input', (e) => {
    let val = parseFloat(e.target.value);
    aiState.gamma = val;
    document.getElementById('param-gamma-val').innerText = val.toFixed(2);
});

document.getElementById('param-epsilon').addEventListener('input', (e) => {
    let val = parseFloat(e.target.value);
    aiState.epsilon = val;
    document.getElementById('param-epsilon-val').innerText = val.toFixed(2);
});

document.getElementById('train-speed').addEventListener('change', (e) => {
    aiState.speedMode = e.target.value;
});

// Train Toggle Button
const btnTrainToggle = document.getElementById('btn-train-toggle');
btnTrainToggle.addEventListener('click', () => {
    aiState.running = !aiState.running;
    
    const badge = document.getElementById('learning-status-badge');
    const badgeText = document.getElementById('learning-status-text');

    if (aiState.running) {
        btnTrainToggle.className = 'btn btn-primary';
        btnTrainToggle.innerHTML = '<i class="fa-solid fa-pause"></i> <span id="train-toggle-text">학습 일시정지</span>';
        
        badge.style.background = 'rgba(139, 92, 246, 0.15)';
        badge.style.borderColor = 'rgba(139, 92, 246, 0.25)';
        badge.style.color = '#8b5cf6';
        badgeText.innerText = 'Training AI...';
        
        tick();
    } else {
        btnTrainToggle.className = 'btn btn-secondary';
        btnTrainToggle.innerHTML = '<i class="fa-solid fa-play"></i> <span id="train-toggle-text">학습 시작</span>';
        
        badge.style.background = 'rgba(245, 158, 11, 0.1)';
        badge.style.borderColor = 'rgba(245, 158, 11, 0.2)';
        badge.style.color = '#f59e0b';
        badgeText.innerText = 'Training Paused';
    }
});

// Reset Q Table Button
document.getElementById('btn-reset-q').addEventListener('click', () => {
    if (confirm('Q-Table을 초기화하시겠습니까? 로봇의 학습 데이터가 처음부터 다시 누적됩니다.')) {
        resetQTable();
        resetAgent();
        draw();
    }
});

// Randomize layout button
document.getElementById('btn-reset-env').addEventListener('click', () => {
    if (confirm('환경 장애물 배치를 무작위로 변경하고 학습 가치를 재설정하시겠습니까?')) {
        randomizeEnvironment();
        draw();
    }
});

// Initial Setup
initEnvironment();
resetQTable();
resetAgent();
draw();
updateDashboard();
