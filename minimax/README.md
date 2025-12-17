# Multi-Dimensional Pong

A multiplayer web-based Pong game featuring 2D, 3D, and 4D variants with real-time gameplay, phone controls via QR codes, and AI opponents.

## Features

- **Multiple Dimensions**: 2D (classic), 3D, and 4D gameplay variants
- **Real-time Multiplayer**: Socket.IO-powered multiplayer with up to 8 players
- **Phone Controls**: QR code integration for phone-based control
- **AI Opponents**: Configurable computer opponents for empty sides
- **Customizable Settings**: Adjustable ball speed, paddle speed, size, and bounce angles
- **Modern Web Technologies**: Three.js for 3D/4D rendering, responsive design

## Game Variants

### 2D Pong (Classic)
- Traditional paddle game
- 2 players (up to 4 with AI)
- Keyboard: A/D keys for movement

### 3D Pong
- Enhanced depth gameplay
- 4 players (up to 6 with AI)
- Keyboard: A/D (X-axis), W/S (Y-axis)

### 4D Pong
- Ultimate challenge with hyperdimensional gameplay
- 6 players (up to 8 with AI)
- Keyboard: A/D (X-axis), W/S (Y-axis), R/F (Z-axis)

## Prerequisites

- Node.js 16.0.0 or higher
- Modern web browser with WebGL support
- For phone controls: a smartphone with camera

## Installation

1. **Clone or download the project files**

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Create environment file (optional):**
   ```bash
   # Create .env file in the project root
   PORT=3000
   NODE_ENV=development
   ```

## Running the Application

### Development Mode

1. **Start the server:**
   ```bash
   npm start
   ```

2. **Open your browser and navigate to:**
   ```
   http://localhost:3000
   ```

### Production Mode

1. **Set environment to production:**
   ```bash
   export NODE_ENV=production
   ```

2. **Start the server:**
   ```bash
   npm start
   ```

## How to Play

### Creating a Game

1. Click "Create Game" on the main menu
2. Enter your player name
3. Select game dimension (2D, 3D, or 4D)
4. Adjust game settings as desired:
   - **Ball Speed**: 1-10 (affects how fast the ball moves)
   - **Paddle Speed**: 1-15 (affects paddle movement speed)
   - **Paddle Size**: 10-50 (affects paddle size)
   - **Max Bounce Angle**: 15-90° (affects ball deflection off paddles)
5. Click "Create Game"

### Joining a Game

1. Click "Join Game" on the main menu
2. Enter the Game ID provided by the host
3. Enter your player name
4. Choose which side to guard (P1-P8 depending on dimension)
5. Click "Join Game"

### Phone Controls

1. As the game host, you'll see a QR code in the lobby
2. Scan the QR code with your phone's camera
3. Your phone browser will connect as a controller
4. Use phone orientation and position to control your paddle
5. Hold the phone button to recalibrate the play area

### Controls

#### Keyboard
- **2D**: A (left), D (right)
- **3D**: A/D (X-axis), W/S (Y-axis)
- **4D**: A/D (X-axis), W/S (Y-axis), R/F (Z-axis)

#### Mouse
- Move mouse to control paddle position
- Works for all dimensions

#### Phone
- Position and orientation control
- Button for recalibration

## Game Rules

- **Host Privilege**: The first player to create a game becomes the host and can start the game
- **Scoring**: Score points by getting the ball past your opponent's paddle
- **AI Opponents**: Empty sides can be filled with AI opponents
- **Real-time**: All players see the same game state simultaneously

## Technical Details

### Architecture
- **Frontend**: Vanilla JavaScript with Three.js for 3D/4D rendering
- **Backend**: Node.js with Express and Socket.IO
- **Real-time Communication**: WebSocket-based with Socket.IO
- **3D Graphics**: Three.js WebGL rendering
- **Phone Integration**: QR codes with browser-based position tracking

### File Structure
```
minimax/
├── server.js              # Main server file
├── package.json           # Dependencies and scripts
├── public/                # Static files
│   ├── index.html        # Main HTML page
│   ├── styles.css        # CSS styling
│   ├── main.js           # Main application logic
│   ├── game.js           # Game engine and Three.js
│   └── socket.js         # Socket.IO client management
└── README.md             # This file
```

### API Endpoints
- `GET /` - Main game page
- `GET /api/games` - List active games
- `GET /api/game/:gameId` - Get specific game details

### Socket.IO Events
- `createGame` - Create new game
- `joinGame` - Join existing game
- `startGame` - Start the game (host only)
- `playerInput` - Send player position
- `phoneConnect` - Connect phone controller
- `phonePosition` - Send phone position data

## Troubleshooting

### Connection Issues
- Ensure the server is running on the correct port
- Check firewall settings for WebSocket connections
- Verify browser WebGL support for 3D/4D games

### Performance Issues
- Reduce game settings (ball speed, paddle size) for better performance
- Close other browser tabs to free up GPU resources
- Use a modern browser with good WebGL support

### Phone Controls Not Working
- Ensure QR code is scannable (good lighting)
- Check phone camera permissions
- Refresh the phone page if connection fails

## Development

### Adding New Features
1. Modify game logic in `server.js` and `game.js`
2. Update UI in `main.js` and `index.html`
3. Adjust styles in `styles.css`

### Building for Production
- Set `NODE_ENV=production`
- Consider using a process manager like PM2
- Set up reverse proxy (nginx) for production deployment

## Browser Compatibility

- **Chrome**: 80+ (recommended)
- **Firefox**: 75+
- **Safari**: 13+
- **Edge**: 80+

WebGL support required for 3D/4D features.

## License

MIT License - Feel free to use and modify for your own projects.

## Credits

Created as part of Roo Code Test 9 - Multi-dimensional gaming challenge.

---

**Enjoy playing Multi-Dimensional Pong!** 🎮