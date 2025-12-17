# 2D, 3D, and 4D Pong

A multiplayer Pong game that supports 2D, 3D, and 4D gameplay dimensions, built with Three.js and Socket.io.

## Features

- **2D Pong**: Classic Pong gameplay with up to 4 players
- **3D Pong**: Extended gameplay in 3D space with up to 6 players
- **4D Pong**: Experimental 4D hypercube gameplay with up to 8 players
- **Multiplayer**: Real-time multiplayer using Socket.io
- **Multiple Input Methods**: Keyboard, mouse, and phone motion controls
- **Web-based**: Runs in any modern web browser

## Project Structure

```
glm/
├── client/                 # Client-side code
│   ├── index.html         # Main HTML file
│   └── js/                # Client JavaScript files
│       ├── main.js        # Main client entry point
│       ├── game.js        # Game logic
│       ├── renderer.js    # Three.js rendering
│       ├── input.js       # Input handling
│       └── network.js     # Network communication
├── server/                # Server-side code
├── shared/                # Shared code
│   └── constants.js       # Game constants
├── server.js              # Server entry point
├── package.json           # Node.js dependencies
└── README.md              # This file
```

## Installation

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npm run dev
```

Or start the production server:
```bash
npm start
```

3. Open your browser and navigate to `http://localhost:3000`

## Controls

### Keyboard
- **A/D**: X-axis control (2D, 3D, 4D)
- **W/S**: Y-axis control (3D, 4D)
- **R/F**: Z-axis control (4D)

### Mouse
- X and Y axis control

### Phone
- Scan QR code on game screen
- Motion controls for X, Y, and Z axes
- Hold button to pause and recalibrate

## Game Settings

The game supports various configurable settings:
- Point speed
- Paddle movement speed
- Play area size
- Paddle size
- Maximum bounce angle
- Computer opponent difficulty

## Technology Stack

- **Frontend**: Three.js, HTML5, CSS3, JavaScript
- **Backend**: Node.js, Express, Socket.io
- **Graphics**: WebGL via Three.js
- **Real-time Communication**: WebSockets via Socket.io

## Development

### Running in Development Mode

```bash
npm run dev
```

This will start the server with nodemon for automatic restarts on file changes.

### Project Setup

This project was set up as a web-based multiplayer game using:
- Three.js for 3D/4D rendering
- Socket.io for real-time multiplayer functionality
- Express for the web server
- Node.js for the backend

## License

ISC