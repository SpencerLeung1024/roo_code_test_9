const socket = io();
const gameManager = new GameManager(socket);

document.getElementById('create-btn').addEventListener('click', () => {
    const dimension = parseInt(document.getElementById('dimension-select').value);
    gameManager.createGame(dimension);
    document.getElementById('controls').style.display = 'none';
});

document.getElementById('join-btn').addEventListener('click', () => {
    const roomId = document.getElementById('room-input').value;
    if (roomId) {
        gameManager.joinGame(roomId);
        document.getElementById('controls').style.display = 'none';
    }
});

socket.on('connect', () => {
    document.getElementById('status').textContent = 'Connected! ID: ' + socket.id;
});

socket.on('disconnect', () => {
    document.getElementById('status').textContent = 'Disconnected';
});
