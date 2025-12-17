# Multidimensional Pong

A web-based multiplayer Pong game that takes the classic concept into higher dimensions. Play in 2D, 3D, or even 4D hypercube arenas against other players or AI opponents.

## Features

-   **Multi-Dimensional Gameplay**:
    -   **2D Pong**: The classic experience in a square arena. Up to 4 players.
    -   **3D Pong**: Play inside a cube. Up to 6 players.
    -   **4D Pong**: Experience a hypercube arena. Up to 8 players.
-   **Cross-Device Control**: Use your smartphone as a controller by scanning a QR code.
-   **Customizable Settings**: Adjust game speed, paddle size, arena dimensions, and more.
-   **AI Opponents**: Empty slots are automatically filled by computer-controlled paddles.

## Installation

1.  Navigate to the project directory:
    ```bash
    cd gemini
    ```
2.  Install dependencies:
    ```bash
    npm install
    ```

## How to Run

1.  Start the server:
    ```bash
    npm start
    ```
2.  Open your browser and navigate to `http://localhost:3000`.

## How to Play

### Objective
Defend your side of the arena! Deflect the ball to prevent it from hitting your wall. If the ball hits your wall, you lose a point (or the opponent gains one, depending on the specific rule set).

### Controls

#### Keyboard
-   **A / D**: Move along the X-axis (Left/Right).
-   **W / S**: Move along the Y-axis (Up/Down) - *3D & 4D only*.
-   **R / F**: Move along the Z-axis (Forward/Backward) - *4D only*.

#### Mouse
-   Move the mouse to control the paddle on the X and Y axes.

#### Phone Controller
1.  On the game screen, look for your player card (e.g., "P1", "P2").
2.  Scan the QR code with your smartphone.
3.  Your phone will connect as a controller.
4.  Tilt and move your phone to control the paddle.
    -   **Recalibrate**: Hold the button on the phone screen to pause sending data and recalibrate your "center" position. Release to resume.

## Game Settings

The first player to join the room becomes the host and can configure the game:
-   **Dimension**: Select 2D, 3D, or 4D.
-   **Arena Size**: Size of the play area.
-   **Ball Speed**: Base speed of the ball.
-   **Paddle Size**: Size of your paddle.
-   **Paddle Speed**: Maximum speed of the paddle (for keyboard users).

## Technologies Used

-   **Node.js & Express**: Server-side framework.
-   **Socket.io**: Real-time bidirectional communication.
-   **Three.js**: 3D rendering engine.
-   **QRCode.js**: QR code generation for mobile connection.
