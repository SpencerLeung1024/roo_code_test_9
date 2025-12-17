const Ball = require('./Ball');
const Player = require('./Player');
const AIPlayer = require('./AIPlayer');
const Physics = require('./Physics');
const Vector = require('../utils/math');

class Room {
    constructor(roomId, io) {
        this.roomId = roomId;
        this.io = io;
        this.dimension = 2; // Default
        this.status = 'waiting';
        this.settings = {
            ballSpeed: 1,
            paddleSpeed: 2,
            arenaSize: 100,
            paddleSize: 20,
            maxBounceAngle: 45,
            aiReactionDelay: 5,
            aiErrorMargin: 10
        };
        this.ball = new Ball(this.dimension, this.settings);
        this.players = {}; // socketId -> Player
        this.sides = {}; // sideIndex -> { type: 'player'|'wall'|'bot', id: socketId }
        this.loopInterval = null;
    }

    initGame(dimension, settings) {
        this.dimension = dimension;
        this.settings = { ...this.settings, ...settings };
        this.ball = new Ball(this.dimension, this.settings);
        
        // Reset sides
        this.sides = {};
        const numSides = 2 * dimension;
        for (let i = 0; i < numSides; i++) {
            this.sides[i] = { type: 'wall' }; // Default to wall
        }
    }

    addPlayer(socketId, side) {
        if (this.players[socketId]) return;
        
        // If side is not specified, find first available
        if (side === undefined) {
            // Preference order: Side 2 (Bottom), Side 3 (Top), then others
            // This ensures Player 1 gets A/D (X-axis) control by default
            const preference = [];
            if (this.dimension >= 2) {
                preference.push(2);
                preference.push(3);
            }
            for (let i = 0; i < 2 * this.dimension; i++) {
                if (i !== 2 && i !== 3) {
                    preference.push(i);
                }
            }

            for (const i of preference) {
                if (this.sides[i] && this.sides[i].type === 'wall') {
                    side = i;
                    break;
                }
            }
        }

        if (side !== undefined) {
            const player = new Player(socketId, side, this.dimension, this.settings);
            this.players[socketId] = player;
            this.sides[side] = { type: 'player', id: socketId };
            return player;
        }
        return null; // No space
    }

    removePlayer(socketId) {
        const player = this.players[socketId];
        if (player) {
            this.sides[player.side] = { type: 'wall' }; // Revert to wall
            delete this.players[socketId];
        }
    }

    addAI(side) {
        console.log(`Adding AI to side ${side}`);
        if (!this.sides[side]) {
            console.error(`Side ${side} does not exist`);
            return;
        }
        if (this.sides[side].type !== 'wall') {
            console.log(`Side ${side} is already occupied by ${this.sides[side].type}`);
            return;
        }

        const aiId = 'AI_' + side + '_' + Date.now();
        const aiPlayer = new AIPlayer(aiId, side, this.dimension, this.settings);
        this.players[aiId] = aiPlayer;
        this.sides[side] = { type: 'bot', id: aiId };
        console.log(`AI added: ${aiId}`);
        this.broadcastState();
    }

    removeAI(side) {
        if (this.sides[side].type === 'bot') {
            const aiId = this.sides[side].id;
            delete this.players[aiId];
            this.sides[side] = { type: 'wall' };
            this.broadcastState();
        }
    }

    updateSettings(newSettings) {
        this.settings = { ...this.settings, ...newSettings };
        // Update ball and players with new settings
        this.ball.setSpeed(this.settings.ballSpeed);
        // Update existing players
        Object.values(this.players).forEach(player => {
            player.paddleSize = this.settings.paddleSize;
            player.speed = this.settings.paddleSpeed;
            player.arenaSize = this.settings.arenaSize;
            if (player.isComputer) {
                player.reactionDelay = this.settings.aiReactionDelay;
                player.errorMargin = this.settings.aiErrorMargin;
            }
        });
        this.broadcastState();
    }

    startGame() {
        if (this.status === 'playing') return;
        this.status = 'playing';
        this.ball.reset();
        this.lastTime = Date.now();
        this.loopInterval = setInterval(() => this.gameLoop(), 1000 / 60);
    }

    stopGame() {
        this.status = 'waiting';
        clearInterval(this.loopInterval);
    }

    gameLoop() {
        const now = Date.now();
        const dt = (now - this.lastTime) / 1000; // Delta time in seconds
        this.lastTime = now;

        // Update AI Players
        Object.values(this.players).forEach(player => {
            if (player.isComputer) {
                player.update(this.ball);
            }
        });

        // Update Ball
        this.ball.update();

        // Check Collisions
        const wallHit = Physics.checkWallCollision(this.ball, this.settings.arenaSize);
        if (wallHit) {
            // Determine which side was hit
            // axis: 0..dim-1. direction: 1 or -1.
            // Side mapping: 
            // Axis 0: -1 -> Side 0, 1 -> Side 1
            // Axis 1: -1 -> Side 2, 1 -> Side 3
            // ...
            const sideIndex = wallHit.axis * 2 + (wallHit.direction === 1 ? 1 : 0);
            const sideConfig = this.sides[sideIndex];

            if (sideConfig.type === 'wall') {
                // Simple bounce
                const normal = new Array(this.dimension).fill(0);
                normal[wallHit.axis] = -wallHit.direction;
                this.ball.reflect(normal);
            } else if (sideConfig.type === 'player' || sideConfig.type === 'bot') {
                const player = this.players[sideConfig.id];
                const paddleBox = Physics.getPaddleBoundingBox(player, this.dimension, this.settings.arenaSize);
                
                if (Physics.checkSphereBoxCollision(this.ball, paddleBox)) {
                    // Hit Paddle
                    const normal = new Array(this.dimension).fill(0);
                    normal[wallHit.axis] = -wallHit.direction;
                    this.ball.reflect(normal);
                    this.ball.increaseSpeed();
                } else {
                    // Missed Paddle - Score/Reset
                    // For now, just reset ball
                    this.ball.reset();
                    // TODO: Update score
                }
            }
        }

        // Broadcast State
        this.broadcastState();
    }

    broadcastState() {
        const state = {
            ball: this.ball,
            players: this.players,
            status: this.status,
            dimension: this.dimension,
            settings: this.settings,
            sides: this.sides
        };
        this.io.to(this.roomId).emit('game_state', state);
    }
    
    handleInput(socketId, data) {
        const player = this.players[socketId];
        if (player) {
            player.handleInput(data.axis, data.value, data.isAbsolute);
        }
    }
}

module.exports = Room;
