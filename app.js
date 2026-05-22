/**
 * ACS GOA Swarm Intelligence Logistics Simulator
 * Core JavaScript Logic
 */

// Grid Dimensions
const GRID_COLS = 20;
const GRID_ROWS = 12;
const TILE_SIZE = 45; // pixel size for one grid cell

// App State
let simulation = {
    running: true,
    speed: 1.0,
    mode: 'acs-goa', // 'static-a-star' or 'acs-goa'
    robotCount: 12,
    robots: [],
    throughput: 0,
    totalDelay: 0,
    deadlocks: 0,
    frameCount: 0,
    grid: [],
    obstacles: [],
    bottleneckZones: [],
    parameters: {
        repulsion: 0.6, // c1
        attraction: 0.8  // c2
    }
};

// Canvas Setup
const canvas = document.getElementById('sim-canvas');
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

// Obstacle (Shelf Layout) & Bottleneck Zones
// 0: empty path, 1: shelf (obstacle)
function initMap() {
    simulation.grid = Array(GRID_ROWS).fill().map(() => Array(GRID_COLS).fill(0));
    simulation.obstacles = [];

    // Create shelves layout (leaving corridors and a central major intersection)
    for (let r = 1; r < GRID_ROWS - 1; r++) {
        for (let c = 1; c < GRID_COLS - 1; c++) {
            // Leave a wide intersection in the middle (cols 8-11, rows 4-7)
            if (c >= 8 && c <= 11 && r >= 4 && r <= 7) {
                continue;
            }
            
            // Create vertical shelf rows with gaps for aisles
            if ((c % 3 === 0 || c % 3 === 1) && r % 4 !== 0) {
                simulation.grid[r][c] = 1;
                simulation.obstacles.push({ r, c });
            }
        }
    }

    // Define Bottleneck Zones (narrow cross paths where collisions occur frequently)
    simulation.bottleneckZones = [
        { x: 8 * TILE_SIZE, y: 4 * TILE_SIZE, width: 4 * TILE_SIZE, height: 4 * TILE_SIZE, label: '중앙 교차로 (Critical Zone)' },
        { x: 2 * TILE_SIZE, y: 4 * TILE_SIZE, width: 2 * TILE_SIZE, height: 4 * TILE_SIZE, label: '서측 게이트' },
        { x: 15 * TILE_SIZE, y: 4 * TILE_SIZE, width: 2 * TILE_SIZE, height: 4 * TILE_SIZE, label: '동측 게이트' }
    ];
}

// Simple A* Pathfinding Implementation
class PriorityQueue {
    constructor() {
        this.elements = [];
    }
    enqueue(element, priority) {
        this.elements.push({ element, priority });
        this.elements.sort((a, b) => a.priority - b.priority);
    }
    dequeue() {
        return this.elements.shift().element;
    }
    isEmpty() {
        return this.elements.length === 0;
    }
}

function heuristic(a, b) {
    // Manhattan distance
    return Math.abs(a.c - b.c) + Math.abs(a.r - b.r);
}

function findAStarPath(startCol, startRow, endCol, endRow) {
    // Check boundaries and obstacle check for start/end
    if (startCol < 0 || startCol >= GRID_COLS || startRow < 0 || startRow >= GRID_ROWS ||
        endCol < 0 || endCol >= GRID_COLS || endRow < 0 || endRow >= GRID_ROWS) return null;

    let pq = new PriorityQueue();
    pq.enqueue({ r: startRow, c: startCol }, 0);

    let cameFrom = {};
    let costSoFar = {};

    let startKey = `${startRow},${startCol}`;
    cameFrom[startKey] = null;
    costSoFar[startKey] = 0;

    const dirs = [
        { r: -1, c: 0 }, { r: 1, c: 0 }, { r: 0, c: -1 }, { r: 0, c: 1 }
    ];

    while (!pq.isEmpty()) {
        let current = pq.dequeue();

        if (current.r === endRow && current.c === endCol) {
            // Path reconstruct
            let path = [];
            let curr = current;
            while (curr !== null) {
                path.push({
                    x: curr.c * TILE_SIZE + TILE_SIZE / 2,
                    y: curr.r * TILE_SIZE + TILE_SIZE / 2
                });
                let parentKey = cameFrom[`${curr.r},${curr.c}`];
                if (parentKey) {
                    let parts = parentKey.split(',');
                    curr = { r: parseInt(parts[0]), c: parseInt(parts[1]) };
                } else {
                    curr = null;
                }
            }
            return path.reverse();
        }

        for (let dir of dirs) {
            let nextR = current.r + dir.r;
            let nextC = current.c + dir.c;

            if (nextR >= 0 && nextR < GRID_ROWS && nextC >= 0 && nextC < GRID_COLS) {
                // Obstacle check
                if (simulation.grid[nextR][nextC] === 1) continue;

                let nextKey = `${nextR},${nextC}`;
                let newCost = costSoFar[`${current.r},${current.c}`] + 1;

                if (!(nextKey in costSoFar) || newCost < costSoFar[nextKey]) {
                    costSoFar[nextKey] = newCost;
                    let priority = newCost + heuristic({ r: nextR, c: nextC }, { r: endRow, c: endCol });
                    pq.enqueue({ r: nextR, c: nextC }, priority);
                    cameFrom[nextKey] = `${current.r},${current.c}`;
                }
            }
        }
    }
    return null; // Path not found
}

// Get Random Empty Grid Cell
function getRandomEmptyCell() {
    let attempts = 0;
    while (attempts < 100) {
        let r = Math.floor(Math.random() * GRID_ROWS);
        let c = Math.floor(Math.random() * GRID_COLS);
        if (simulation.grid[r][c] === 0) {
            // Ensure not in active start areas to avoid overlaps instantly
            return { r, c };
        }
        attempts++;
    }
    return { r: 0, c: 0 };
}

// Robot Class
class Robot {
    constructor(id) {
        this.id = id;
        this.resetPosition();
        this.radius = 12;
        this.vx = 0;
        this.vy = 0;
        this.maxSpeed = 2.0;
        
        // Stuck & Stat trackers
        this.stuckTimer = 0;
        this.isStuck = false;
        this.totalWaitTime = 0;
        this.successCount = 0;
        this.mode = simulation.mode;
        
        // Debug GOA vectors
        this.forceAttraction = { x: 0, y: 0 };
        this.forceRepulsion = { x: 0, y: 0 };
    }

    resetPosition() {
        let start = getRandomEmptyCell();
        this.x = start.c * TILE_SIZE + TILE_SIZE / 2;
        this.y = start.r * TILE_SIZE + TILE_SIZE / 2;
        this.assignNewTarget();
    }

    assignNewTarget() {
        let target = getRandomEmptyCell();
        this.targetGrid = target;
        this.targetX = target.c * TILE_SIZE + TILE_SIZE / 2;
        this.targetY = target.r * TILE_SIZE + TILE_SIZE / 2;
        
        // Calculate initial A* Path
        let startC = Math.floor(this.x / TILE_SIZE);
        let startR = Math.floor(this.y / TILE_SIZE);
        this.path = findAStarPath(startC, startR, target.c, target.r);
        this.pathIndex = 0;

        if (!this.path) {
            // fallback to random if pathing fails
            this.resetPosition();
        }
    }

    update(robots, speedMultiplier) {
        this.mode = simulation.mode;
        let speedLimit = this.maxSpeed * speedMultiplier;
        
        // Goal Check
        let distToFinalTarget = Math.hypot(this.targetX - this.x, this.targetY - this.y);
        if (distToFinalTarget < 16) {
            simulation.throughput++;
            this.successCount++;
            this.assignNewTarget();
            return;
        }

        // Standard dynamic path tracking
        if (!this.path || this.pathIndex >= this.path.length) {
            this.assignNewTarget();
            return;
        }

        // Get current waypoint
        let waypoint = this.path[this.pathIndex];
        let distToWaypoint = Math.hypot(waypoint.x - this.x, waypoint.y - this.y);
        if (distToWaypoint < 15 && this.pathIndex < this.path.length - 1) {
            this.pathIndex++;
            waypoint = this.path[this.pathIndex];
        }

        if (this.mode === 'static-a-star') {
            this.updateStaticAStar(waypoint, robots, speedLimit);
        } else {
            this.updateACSGOA(waypoint, robots, speedLimit);
        }

        // Update Position
        this.x += this.vx;
        this.y += this.vy;

        // Keep inside boundaries
        this.x = Math.max(this.radius, Math.min(canvas.width - this.radius, this.x));
        this.y = Math.max(this.radius, Math.min(canvas.height - this.radius, this.y));

        // Evaluate Stuck State (Deadlock detection)
        let velocity = Math.hypot(this.vx, this.vy);
        if (velocity < 0.1) {
            this.stuckTimer++;
            this.totalWaitTime += (1 / 60) * speedMultiplier;
            simulation.totalDelay += (1 / 60) * speedMultiplier;
            if (this.stuckTimer > 60) { // 1 sec at 60fps
                this.isStuck = true;
            }
        } else {
            this.stuckTimer = 0;
            this.isStuck = false;
        }
    }

    updateStaticAStar(waypoint, robots, speedLimit) {
        // Destination direction vector
        let dx = waypoint.x - this.x;
        let dy = waypoint.y - this.y;
        let dist = Math.hypot(dx, dy);
        
        let targetVx = (dx / (dist || 1)) * speedLimit;
        let targetVy = (dy / (dist || 1)) * speedLimit;

        // Collision Check ahead (A* has static paths, it only stops if blocked)
        let isBlocked = false;
        for (let other of robots) {
            if (other.id === this.id) continue;
            let d = Math.hypot(other.x - this.x, other.y - this.y);
            
            // If another robot is close and in front of the movement direction
            if (d < 24) {
                let dotProduct = ((other.x - this.x) * targetVx + (other.y - this.y) * targetVy) / (d * speedLimit);
                if (dotProduct > 0) { // Other robot is in moving direction
                    isBlocked = true;
                    break;
                }
            }
        }

        if (isBlocked) {
            this.vx = 0;
            this.vy = 0;
        } else {
            this.vx = targetVx;
            this.vy = targetVy;
        }
    }

    updateACSGOA(waypoint, robots, speedLimit) {
        // GOA Model Formulation:
        // Force_total = Attraction_Force (to waypoint) + Social_Interaction_Forces (from other robots & walls)
        
        // 1. Destination Attraction Force (c2)
        let dx = waypoint.x - this.x;
        let dy = waypoint.y - this.y;
        let dist = Math.hypot(dx, dy);
        
        let attX = (dx / (dist || 1)) * simulation.parameters.attraction * speedLimit;
        let attY = (dy / (dist || 1)) * simulation.parameters.attraction * speedLimit;
        this.forceAttraction = { x: attX, y: attY };

        // 2. Swarm Social Interaction Forces (Repulsion c1)
        let repX = 0;
        let repY = 0;
        const socialRange = 55; // 감지 반경

        for (let other of robots) {
            if (other.id === this.id) continue;

            let rx = other.x - this.x;
            let ry = other.y - this.y;
            let r = Math.hypot(rx, ry);

            if (r < socialRange) {
                // GOA Social Interaction function approximation
                // Very small r -> Strong repulsion (Negative force)
                // Comfort zone r ~ 24px -> Zero force
                // Repulsion weight increases dynamically as parameter c1 increases
                let strength = 0;
                if (r < 24) {
                    strength = -5.0 * (1.0 - (r / 24)) * simulation.parameters.repulsion;
                } else {
                    // Slight repulsive nudge up to social range
                    strength = -0.5 * (1.0 - (r / socialRange)) * simulation.parameters.repulsion;
                }
                
                // Repel: opposite direction of vector to 'other'
                repX += (rx / (r || 1)) * strength;
                repY += (ry / (r || 1)) * strength;
            }
        }

        // 3. Wall/Obstacle Repulsion (Avoid running into Shelves dynamically)
        let wallRepX = 0;
        let wallRepY = 0;
        const obstacleRange = 26;

        for (let obs of simulation.obstacles) {
            let obsX = obs.c * TILE_SIZE + TILE_SIZE / 2;
            let obsY = obs.r * TILE_SIZE + TILE_SIZE / 2;
            
            let rx = obsX - this.x;
            let ry = obsY - this.y;
            let r = Math.hypot(rx, ry);

            if (r < obstacleRange + 4) {
                let strength = -6.0 * (1.0 - (r / (obstacleRange + 4)));
                wallRepX += (rx / (r || 1)) * strength;
                wallRepY += (ry / (r || 1)) * strength;
            }
        }

        this.forceRepulsion = { x: repX + wallRepX, y: repY + wallRepY };

        // Combine Forces (vector addition)
        let fx = attX + this.forceRepulsion.x;
        let fy = attY + this.forceRepulsion.y;

        // Apply velocity with smoothing (inertia)
        let ease = 0.15;
        this.vx += (fx - this.vx) * ease;
        this.vy += (fy - this.vy) * ease;

        // Limit to max speed
        let speed = Math.hypot(this.vx, this.vy);
        if (speed > speedLimit) {
            this.vx = (this.vx / speed) * speedLimit;
            this.vy = (this.vy / speed) * speedLimit;
        }
    }

    draw() {
        // Draw path (light trace)
        if (this.path && this.pathIndex < this.path.length) {
            ctx.beginPath();
            ctx.strokeStyle = this.mode === 'acs-goa' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)';
            ctx.lineWidth = 2;
            ctx.moveTo(this.x, this.y);
            for (let i = this.pathIndex; i < this.path.length; i++) {
                ctx.lineTo(this.path[i].x, this.path[i].y);
            }
            ctx.stroke();

            // Destination flag/marker
            let dest = this.path[this.path.length - 1];
            ctx.beginPath();
            ctx.arc(dest.x, dest.y, 4, 0, Math.PI * 2);
            ctx.fillStyle = this.mode === 'acs-goa' ? '#10b981' : '#ef4444';
            ctx.fill();
        }

        // Draw GOA sensory field if active
        if (this.mode === 'acs-goa') {
            ctx.beginPath();
            ctx.arc(this.x, this.y, 35, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(16, 185, 129, 0.03)';
            ctx.strokeStyle = 'rgba(16, 185, 129, 0.08)';
            ctx.lineWidth = 1;
            ctx.fill();
            ctx.stroke();

            // Draw interaction force vector lines for educational analysis
            ctx.beginPath();
            ctx.strokeStyle = '#60a5fa'; // Blue arrow for attraction
            ctx.lineWidth = 1.5;
            ctx.moveTo(this.x, this.y);
            ctx.lineTo(this.x + this.forceAttraction.x * 12, this.y + this.forceAttraction.y * 12);
            ctx.stroke();

            if (Math.hypot(this.forceRepulsion.x, this.forceRepulsion.y) > 0.1) {
                ctx.beginPath();
                ctx.strokeStyle = '#f43f5e'; // Rose arrow for repulsion
                ctx.lineWidth = 1.5;
                ctx.moveTo(this.x, this.y);
                ctx.lineTo(this.x + this.forceRepulsion.x * 12, this.y + this.forceRepulsion.y * 12);
                ctx.stroke();
            }
        }

        // Draw Robot body
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        
        if (this.isStuck) {
            ctx.fillStyle = '#ef4444'; // Red if deadlock stuck
            ctx.shadowColor = 'rgba(239, 68, 68, 0.8)';
            ctx.shadowBlur = 8;
        } else {
            ctx.fillStyle = this.mode === 'acs-goa' ? '#10b981' : '#f59e0b';
            ctx.shadowColor = this.mode === 'acs-goa' ? 'rgba(16, 185, 129, 0.5)' : 'rgba(245, 158, 11, 0.5)';
            ctx.shadowBlur = 6;
        }
        ctx.fill();
        ctx.shadowBlur = 0; // Reset shadow

        // Inner core
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius - 4, 0, Math.PI * 2);
        ctx.fillStyle = '#0f172a';
        ctx.fill();

        // Label (Robot ID)
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 9px Outfit';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.id, this.x, this.y);
    }
}

// Initialize Robots
function setupRobots() {
    simulation.robots = [];
    for (let i = 1; i <= simulation.robotCount; i++) {
        simulation.robots.push(new Robot(i));
    }
}

// Draw Warehouse grid, shelves & annotations
function drawMap() {
    // Draw grid mesh lines (subtle)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.02)';
    ctx.lineWidth = 1;
    for (let c = 0; c <= GRID_COLS; c++) {
        ctx.beginPath();
        ctx.moveTo(c * TILE_SIZE, 0);
        ctx.lineTo(c * TILE_SIZE, canvas.height);
        ctx.stroke();
    }
    for (let r = 0; r <= GRID_ROWS; r++) {
        ctx.beginPath();
        ctx.moveTo(0, r * TILE_SIZE);
        ctx.lineTo(canvas.width, r * TILE_SIZE);
        ctx.stroke();
    }

    // Draw Bottleneck Area indicators
    for (let zone of simulation.bottleneckZones) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.02)';
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.12)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.fillRect(zone.x, zone.y, zone.width, zone.height);
        ctx.strokeRect(zone.x, zone.y, zone.width, zone.height);
        ctx.setLineDash([]); // Reset
        
        ctx.fillStyle = 'rgba(239, 68, 68, 0.4)';
        ctx.font = '500 10px Plus Jakarta Sans';
        ctx.textAlign = 'left';
        ctx.fillText(zone.label, zone.x + 8, zone.y + 15);
    }

    // Draw Shelves (Obstacles)
    for (let obs of simulation.obstacles) {
        let x = obs.c * TILE_SIZE + 4;
        let y = obs.r * TILE_SIZE + 4;
        let w = TILE_SIZE - 8;
        let h = TILE_SIZE - 8;
        
        // Glassmorphic rounded rectangles representing logistics racks
        ctx.fillStyle = 'rgba(51, 65, 85, 0.7)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 1;
        
        // Draw round rectangle
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 6);
        ctx.fill();
        ctx.stroke();

        // Shelf texture details (rows)
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.beginPath();
        ctx.moveTo(x + 2, y + h/2);
        ctx.lineTo(x + w - 2, y + h/2);
        ctx.stroke();
    }
}

// Calculate Metrics for Dashboard update
function updateDashboard() {
    // 1. Throughput (Cumulative delivery count)
    document.getElementById('val-throughput').innerText = simulation.throughput;

    // 2. Average Delay
    let avgDelay = (simulation.totalDelay / (simulation.robotCount || 1)).toFixed(1);
    document.getElementById('val-delay').innerText = `${avgDelay}s`;

    // 3. Deadlock count (Stuck robot count)
    let stuckCount = simulation.robots.filter(r => r.isStuck).length;
    // Accumulate deadlock events over frames
    if (simulation.frameCount % 60 === 0 && stuckCount > 1) {
        simulation.deadlocks += Math.floor(stuckCount / 2);
    }
    document.getElementById('val-deadlock').innerText = simulation.deadlocks;

    // 4. System Efficiency calculation
    // Efficiency = (active time / (active time + delay time)) * 100
    let totalActive = simulation.frameCount / 60 * simulation.robotCount;
    let efficiency = 100;
    if (totalActive > 0) {
        efficiency = Math.max(10, Math.round((1 - (simulation.totalDelay / totalActive)) * 100));
    }
    document.getElementById('val-efficiency').innerText = `${efficiency}%`;

    // 5. Congestion rate (Robots currently in bottleneck zones with low speed)
    let congestedRobots = 0;
    for (let robot of simulation.robots) {
        // check if inside any bottleneck
        let inside = false;
        for (let zone of simulation.bottleneckZones) {
            if (robot.x >= zone.x && robot.x <= zone.x + zone.width &&
                robot.y >= zone.y && robot.y <= zone.y + zone.height) {
                inside = true;
                break;
            }
        }
        let speed = Math.hypot(robot.vx, robot.vy);
        if (inside && speed < 0.8) {
            congestedRobots++;
        }
    }
    let congestionRate = Math.round((congestedRobots / simulation.robotCount) * 100);
    document.getElementById('congestion-rate-val').innerText = `${congestionRate}%`;
    document.getElementById('congestion-bar').style.width = `${congestionRate}%`;

    // 6. Rerouting Factor (A* has fixed 1.0x path factor, GOA has dynamic swarm bypass factor)
    let rerouteFactor = 1.0;
    if (simulation.mode === 'acs-goa') {
        // Average length of deviation due to repulsion forces
        let totalDeviation = 0;
        for (let robot of simulation.robots) {
            let repMagnitude = Math.hypot(robot.forceRepulsion.x, robot.forceRepulsion.y);
            totalDeviation += repMagnitude;
        }
        rerouteFactor = 1.0 + (totalDeviation / simulation.robotCount) * 0.4;
    }
    let displayReroute = rerouteFactor.toFixed(2);
    document.getElementById('reroute-val').innerText = `${displayReroute}x`;
    document.getElementById('reroute-bar').style.width = `${Math.min(100, (rerouteFactor - 1.0) * 300 + 10)}%`;
}

// Reset Stats on mode or configuration change
function resetStats() {
    simulation.throughput = 0;
    simulation.totalDelay = 0;
    simulation.deadlocks = 0;
    simulation.frameCount = 0;
    setupRobots();
}

// Main Simulation Loop
function tick() {
    if (!simulation.running) return;

    // Clear Canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw Map background & elements
    drawMap();

    // Update & Draw Robots
    for (let robot of simulation.robots) {
        robot.update(simulation.robots, simulation.speed);
        robot.draw();
    }

    simulation.frameCount++;
    
    // Update UI Stats periodically
    if (simulation.frameCount % 10 === 0) {
        updateDashboard();
    }

    requestAnimationFrame(tick);
}

// Event Listeners for controls
document.getElementById('algorithm-mode').addEventListener('change', (e) => {
    simulation.mode = e.target.value;
    
    // Update badge styling
    const badge = document.getElementById('algo-indicator');
    const badgeName = document.getElementById('current-algo-name');
    
    if (simulation.mode === 'acs-goa') {
        badge.style.background = 'rgba(16, 185, 129, 0.1)';
        badge.style.borderColor = 'rgba(16, 185, 129, 0.2)';
        badge.style.color = '#10b981';
        badgeName.innerText = 'ACS GOA Mode';
    } else {
        badge.style.background = 'rgba(239, 68, 68, 0.1)';
        badge.style.borderColor = 'rgba(239, 68, 68, 0.2)';
        badge.style.color = '#ef4444';
        badgeName.innerText = 'Static A* Mode';
    }
    resetStats();
});

document.getElementById('robot-count').addEventListener('input', (e) => {
    let count = parseInt(e.target.value);
    simulation.robotCount = count;
    document.getElementById('robot-count-val').innerText = `${count}대`;
    resetStats();
});

document.getElementById('sim-speed').addEventListener('input', (e) => {
    let speed = parseFloat(e.target.value);
    simulation.speed = speed;
    document.getElementById('sim-speed-val').innerText = `${speed.toFixed(1)}x`;
});

// GOA Parameters Event Listeners
document.getElementById('goa-repulsion').addEventListener('input', (e) => {
    let val = parseFloat(e.target.value);
    simulation.parameters.repulsion = val;
    document.getElementById('goa-repulsion-val').innerText = val.toFixed(1);
});

document.getElementById('goa-attraction').addEventListener('input', (e) => {
    let val = parseFloat(e.target.value);
    simulation.parameters.attraction = val;
    document.getElementById('goa-attraction-val').innerText = val.toFixed(1);
});

// Play / Pause Button
const btnPlayPause = document.getElementById('btn-play-pause');
btnPlayPause.addEventListener('click', () => {
    simulation.running = !simulation.running;
    if (simulation.running) {
        btnPlayPause.className = 'btn btn-primary';
        btnPlayPause.innerHTML = '<i class="fa-solid fa-pause"></i> <span id="play-pause-text">일시정지</span>';
        tick();
    } else {
        btnPlayPause.className = 'btn btn-secondary';
        btnPlayPause.innerHTML = '<i class="fa-solid fa-play"></i> <span id="play-pause-text">재개</span>';
    }
});

// Reset Button
document.getElementById('btn-reset').addEventListener('click', () => {
    resetStats();
    if (!simulation.running) {
        simulation.running = true;
        btnPlayPause.className = 'btn btn-primary';
        btnPlayPause.innerHTML = '<i class="fa-solid fa-pause"></i> <span id="play-pause-text">일시정지</span>';
        tick();
    }
});

// Application Bootstrapping
initMap();
setupRobots();
tick();
updateDashboard();
