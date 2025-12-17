const Room = require('./server/game/Room');
const Physics = require('./server/game/Physics');

// Mock IO
const io = {
    to: () => ({ emit: () => {} })
};

console.log('--- Starting 4D Logic Test ---');

const room = new Room('test-4d', io);
room.initGame(4, { arenaSize: 100, ballSpeed: 1, paddleSize: 20 });

console.log(`Game Dimension: ${room.dimension}`);

// Add player to Side 1 (Fixed X = +50)
// Side 1 guards the positive X wall.
const p2 = room.addPlayer('p2', 1);
console.log(`Player 2 Side: ${p2.side} (Should be 1)`);
console.log(`Player 2 Position: ${JSON.stringify(p2.position)} (Should be [0, 0, 0])`);

// Ball setup
// Place ball near the positive X wall, moving towards it.
room.ball.position = [48, 0, 0, 0];
room.ball.velocity = [2, 0, 0, 0]; // Speed 2
room.ball.radius = 2;

console.log(`Ball Start Pos: ${JSON.stringify(room.ball.position)}`);
console.log(`Ball Start Vel: ${JSON.stringify(room.ball.velocity)}`);

// Run loop
// Frame 1: Pos -> [50, 0, 0, 0]. Collision check.
// Paddle is at X=50. Y=0, Z=0, W=0. Size=20.
// Ball Y,Z,W are 0. Within paddle bounds [-10, 10].
// Should hit.

room.gameLoop();

console.log(`Ball Pos after 1 frame: ${JSON.stringify(room.ball.position)}`);
console.log(`Ball Vel after 1 frame: ${JSON.stringify(room.ball.velocity)}`);

if (room.ball.velocity[0] < 0) {
    console.log('SUCCESS: Ball bounced off paddle');
} else {
    console.log('FAILURE: Ball did not bounce');
}

// Test W-axis movement
// Side 6 (Fixed W = -50)
const p3 = room.addPlayer('p3', 6);
console.log(`Player 3 Side: ${p3.side} (Should be 6)`);
// P3 controls X, Y, Z.
// Input Axis 0 (X) -> Local 0
// Input Axis 1 (Y) -> Local 1
// Input Axis 2 (Z) -> Local 2
// Input Axis 3 (W) -> Ignored (Fixed)

p3.handleInput(0, 1); // Move +X
console.log(`Player 3 Pos after +X input: ${JSON.stringify(p3.position)}`);

if (p3.position[0] > 0) {
    console.log('SUCCESS: Player 3 moved in X');
} else {
    console.log('FAILURE: Player 3 did not move');
}
