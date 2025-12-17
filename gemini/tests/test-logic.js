const Room = require('./server/game/Room');

const mockIo = {
    to: (roomId) => ({
        emit: (event, data) => {
            // console.log(`Event: ${event}`, data);
        }
    })
};

console.log('Initializing Room...');
const room = new Room('test-room', mockIo);
room.initGame(2, { ballSpeed: 5, arenaSize: 100 });

// Add player
console.log('Adding players...');
const p1 = room.addPlayer('p1', 0); // Left side (-X)
const p2 = room.addPlayer('p2', 1); // Right side (+X)

console.log('Players added:', Object.keys(room.players));

console.log('Starting Game...');
room.startGame();

// Simulate some ticks
console.log('Simulating 60 ticks...');
for (let i = 0; i < 60; i++) {
    room.gameLoop();
    if (i % 10 === 0) {
        console.log(`Tick ${i}: Ball at [${room.ball.position.map(n => n.toFixed(2)).join(', ')}]`);
    }
}

room.stopGame();
console.log('Test complete');
