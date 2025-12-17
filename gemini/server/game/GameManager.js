const Room = require('./Room');

class GameManager {
    constructor(io) {
        this.io = io;
        this.rooms = {}; // roomId -> Room
    }

    createRoom(roomId) {
        if (this.rooms[roomId]) return this.rooms[roomId];
        const room = new Room(roomId, this.io);
        this.rooms[roomId] = room;
        return room;
    }

    getRoom(roomId) {
        return this.rooms[roomId];
    }

    deleteRoom(roomId) {
        if (this.rooms[roomId]) {
            this.rooms[roomId].stopGame();
            delete this.rooms[roomId];
        }
    }
}

module.exports = GameManager;
