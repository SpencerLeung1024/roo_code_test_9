# UI Design - N-Dimensional Pong

## Overview

This document covers the visual design for the N-Dimensional Pong game, addressing the unique challenge of representing 3D and 4D gameplay on a 2D screen, as well as the game setup flow and in-game interface elements.

## Visualization Strategies by Dimension

### 2D Pong Visualization

Classic top-down view using Three.js OrthographicCamera.

```
┌─────────────────────────────────────┐
│ P4 (Top)                            │
│ ┌───────────────────────────────┐   │
│ │                               │   │
│P│              ●                │P  │
│1│            →                  │2  │
│ │                               │   │
│ └───────────────────────────────┘   │
│ P3 (Bottom)                         │
└─────────────────────────────────────┘
```

**Elements:**
- 2D square play area
- Ball as a circle/dot
- Paddles as line segments on each edge
- Simple, clean aesthetic
- Color-coded paddles per player

### 3D Pong Visualization

Perspective view of a cube with depth cues.

**Primary View: Perspective Camera**
- Camera positioned outside the cube at an angle
- Shows three visible faces of the cube
- Player's own face is the closest visible face

**Depth Perception Aids:**

1. **Grid Lines on Cube Faces**
   - Subtle grid pattern on each face
   - Helps judge depth and position
   - Fade with distance

2. **Ball Shadow/Projection**
   - Shadow projected onto floor of cube
   - Shadow projected onto back wall
   - Lines connecting ball to shadows

3. **Ball Size Scaling**
   - Ball appears smaller when farther away
   - Exaggerated scale factor for clarity

4. **Trail Effect**
   - Ball leaves fading trail of positions
   - Shows trajectory and helps predict path

5. **Color Gradient by Depth**
   - Objects fade slightly when distant
   - Floor/walls use depth-based shading

```
3D View Mockup - Perspective
                    _______________
                   /              /|
                  /      ●       / |  ← Ball with shadow below
                 /______________/  |
                 |              |  |
                 |    Player    |  |
                 |    Paddle    |  / 
                 |______________|/
                       ↓
                    Shadow on floor
```

**Alternative Views (Toggle):**

1. **Orthographic Top-Down**
   - X-Z plane view from above
   - Good for horizontal positioning
   - Shows depth as vertical position

2. **Side View**
   - X-Y or Y-Z plane
   - Useful for vertical positioning

### 4D Pong Visualization

The most challenging visualization. Multiple approaches combined.

**Understanding 4D in 3D Terms:**
- A 4D hypercube (tesseract) has 8 cubic "cells"
- Each cell is a 3D boundary where a player can be
- The ball moves through 4D space

**Primary Approach: Projection with W-Axis Encoding**

Project 4D coordinates to 3D, then render 3D scene:

1. **W-Axis as Color/Size**
   - Ball color shifts along spectrum based on W position
   - Blue (w=-1) → Green (w=0) → Red (w=+1)
   - Ball size also changes: larger when w is near player's cell

2. **Dual 3D Views**
   - Show two 3D cubes side by side
   - Left cube: w < 0 slice
   - Right cube: w > 0 slice
   - Ball appears in cube closest to its w-position
   - Fade ball between cubes as it crosses w=0

```
4D View - Dual Cube Projection

   w < 0 Space                    w > 0 Space
┌─────────────────┐          ┌─────────────────┐
│                 │          │                 │
│    ●────────────│──────────│─────→           │
│  (fading out)   │   Ball   │   (fading in)   │
│                 │ crossing │                 │
└─────────────────┘          └─────────────────┘
     Player 7                      Player 8
   guards w=-1                   guards w=+1
```

3. **Tesseract Wireframe Reference**
   - Small tesseract wireframe in corner
   - Shows ball position as a dot
   - Rotates to show all dimensions
   - Players can reference for global position

4. **W-Axis Indicator**
   - Vertical slider showing ball's W position
   - Color-coded to match ball color
   - Marks where player paddles are in W

**Player Perspective:**

Each player views from their assigned cell:
- Faces 0-5 (X, Y, Z boundaries): See 3D cube with W color encoding
- Faces 6-7 (W boundaries): See 3D slice of hypercube space

**Depth Cues for 4D (all standard 3D cues plus):**

1. **W-Position Color Gradient**
   - Everything shifts color based on W distance from viewer

2. **Transparency for W-Distance**
   - Objects far in W become slightly transparent

3. **Audio Cues**
   - Sound pitch changes with W position
   - High pitch: ball in +W direction
   - Low pitch: ball in -W direction

4. **Radar/Minimap**
   - 2D top-down view of X-Z plane
   - Separate 2D view of Y-W plane
   - Ball shown as dot in both

## Color Scheme

### Player Colors
Distinct colors for each player position:

```
2D/3D/4D Common:
  P1 (x=-1): Blue    #3498db
  P2 (x=+1): Red     #e74c3c
  P3 (y=-1): Green   #2ecc71
  P4 (y=+1): Yellow  #f1c40f

3D/4D Additional:
  P5 (z=-1): Purple  #9b59b6
  P6 (z=+1): Orange  #e67e22

4D Additional:
  P7 (w=-1): Cyan    #1abc9c
  P8 (w=+1): Pink    #fd79a8
```

### UI Colors
```
Background:    #1a1a2e
Surface:       #16213e
Primary:       #0f3460
Accent:        #e94560
Text Primary:  #ffffff
Text Secondary:#a0a0a0
```

### Ball Color
- 2D/3D: White with glow effect
- 4D: W-position dependent (blue to red spectrum)

## Game Setup UI Flow

```mermaid
flowchart TD
    Start[Landing Page] --> Choice{New or Join?}
    
    Choice -->|Create Game| Lobby[Host Lobby]
    Choice -->|Join Game| JoinInput[Enter Room Code]
    
    JoinInput --> JoinLobby[Player Lobby]
    
    Lobby --> DimSelect[Select Dimension<br>2D/3D/4D]
    DimSelect --> FaceConfig[Configure Faces<br>Player/AI/Wall]
    FaceConfig --> Settings[Game Settings]
    Settings --> WaitPlayers[Wait for Players]
    
    JoinLobby --> SelectFace[Select Available Face]
    SelectFace --> WaitStart[Wait for Host]
    
    WaitPlayers --> StartGame[Start Game]
    WaitStart --> StartGame
    
    StartGame --> GameView[Game View]
    GameView --> ScoreEvent{Point Scored}
    ScoreEvent -->|Continue| GameView
    ScoreEvent -->|Game Over| Results[Results Screen]
    
    Results -->|Play Again| Lobby
    Results -->|Exit| Start
```

### Screen Descriptions

#### 1. Landing Page
- Game title and logo
- "Create Game" button
- "Join Game" button with room code input
- Optional: Quick play (auto-join available room)

#### 2. Host Lobby
**Dimension Selection:**
```
┌────────────────────────────────────────┐
│  Select Game Type                      │
│                                        │
│  ┌──────┐  ┌──────┐  ┌──────┐         │
│  │  2D  │  │  3D  │  │  4D  │         │
│  │ ○──○ │  │ Cube │  │Tesse │         │
│  │      │  │      │  │ract  │         │
│  └──────┘  └──────┘  └──────┘         │
│                                        │
└────────────────────────────────────────┘
```

**Face Configuration:**
Visual representation of play area with clickable faces.
Click to cycle: Player → AI → Wall

**Settings Panel:**
Sliders and inputs for all configurable values.

#### 3. Player Lobby
- Show current game configuration (read-only)
- Visual of play area with available faces highlighted
- Click to claim a face
- QR code for phone connection appears after claiming face

#### 4. Waiting Screen
- List of connected players
- Face assignments shown visually
- "Ready" toggle for each player
- Host has "Start Game" button (enabled when at least 2 faces have players/AI)

## In-Game HUD Elements

### Layout

```
┌─────────────────────────────────────────────────────┐
│ Score Display                          Room: ABC123 │
│ P1: 5  P2: 3  P3: 1  P4: 2                         │
├─────────────────────────────────────────────────────┤
│                                                     │
│                                                     │
│                    GAME VIEW                        │
│                                                     │
│                                                     │
│                                                     │
├─────────────────────────────────────────────────────┤
│ ┌────┐                                    ┌──────┐ │
│ │QR  │  Connection: ●                    │Pause │ │
│ │Code│  Phone: ●                         │  ⏸   │ │
│ └────┘                                    └──────┘ │
└─────────────────────────────────────────────────────┘
```

### HUD Components

#### Score Display (Top)
- Player scores with color-coded labels
- Updates on score events with brief animation
- Compact horizontal layout

#### Room Code (Top-Right)
- Small text showing current room
- For reference when sharing

#### Connection Status (Bottom-Left)
- Indicator for WebSocket connection
- Indicator for phone connection (if any)
- Green = connected, Red = disconnected

#### QR Code (Bottom-Left)
- Small QR code for phone connection
- Expands on hover/click
- Only shown if player has claimed a face

#### Controls Reminder (Bottom-Center, 4D only)
- Brief reminder of controls
- A/D: X, W/S: Y, R/F: Z
- Fades after a few seconds

#### Pause Button (Bottom-Right)
- Pause game
- Opens pause menu overlay

#### Depth Indicator (Right Side, 3D/4D)
- Vertical bar showing ball's Z position (3D)
- Additional bar for W position (4D)

### Pause Menu Overlay

```
┌─────────────────────────┐
│        PAUSED           │
│                         │
│   [ Resume ]            │
│   [ Settings ]          │
│   [ Leave Game ]        │
│                         │
│   Paused by: Player 1   │
└─────────────────────────┘
```

### Score Event Overlay

Brief overlay when a point is scored:
```
┌─────────────────────────┐
│                         │
│    PLAYER 2 SCORES!     │
│                         │
│      5 - 3              │
│                         │
└─────────────────────────┘
```
Shown for 2 seconds, then game continues.

### Game Over Screen

```
┌─────────────────────────────────────────┐
│                                         │
│           GAME OVER                     │
│                                         │
│         PLAYER 1 WINS!                  │
│                                         │
│   ┌─────────────────────┐               │
│   │ P1: 10  ★           │               │
│   │ P2:  7              │               │
│   │ P3:  4              │               │
│   │ P4:  2              │               │
│   └─────────────────────┘               │
│                                         │
│   [ Play Again ]    [ Exit ]            │
│                                         │
└─────────────────────────────────────────┘
```

## Mobile Phone Interface

Minimal interface focused on input only.

### Phone Screen Layout

```
┌─────────────────────────────┐
│                             │
│  Connected to: Room ABC123  │
│  Controlling: Player 1      │
│                             │
│  ┌───────────────────────┐  │
│  │                       │  │
│  │                       │  │
│  │     CALIBRATION       │  │
│  │        AREA           │  │
│  │                       │  │
│  │  Move phone to move   │  │
│  │       paddle          │  │
│  │                       │  │
│  │                       │  │
│  └───────────────────────┘  │
│                             │
│  ╔═══════════════════════╗  │
│  ║                       ║  │
│  ║   HOLD TO RECENTER    ║  │
│  ║                       ║  │
│  ╚═══════════════════════╝  │
│                             │
│  Position: X: 0.2 Y: -0.1   │
│                             │
└─────────────────────────────┘
```

### Phone UI Elements

#### Connection Status
- Room code and player assignment
- Connection indicator

#### Calibration Area
- Visual representation of current position
- Shows X, Y, Z (for 4D) as crosshairs or dot

#### Recenter Button
- Large button at bottom
- Hold to pause sending position
- Release to set new center point

#### Debug Position Display
- Current position values (can be hidden)
- Useful for testing and calibration

### Phone Interaction Flow

1. Scan QR code from game
2. Page loads with connection info
3. Press "Connect" to establish WebSocket
4. Hold phone in comfortable position
5. Press and release calibration button
6. Tilt/move phone to control paddle
7. Hold button anytime to recalibrate

## Visual Effects

### Ball Effects
- Glow shader for ball
- Motion blur/trail for fast movement
- Bounce flash effect on paddle hit

### Paddle Effects
- Highlight on own paddle
- Subtle pulse when ball approaching
- Hit flash animation

### Transitions
- Smooth camera transitions between views
- Fade transitions for UI overlays
- Score animation (number increment)

### Audio Feedback (if implemented)
- Ball bounce sound
- Score sound
- UI interaction sounds
- W-axis position audio cue (4D)

## Responsive Design

### Desktop (> 1024px)
- Full layout as described
- Optimal game view size

### Tablet (768-1024px)
- Condensed HUD
- Touch controls available
- QR code in menu (not always visible)

### Mobile Browser (< 768px)
- Not recommended for playing
- Show message suggesting desktop or phone controller
- Can spectate with simplified view

## Accessibility Considerations

### Color Blind Support
- Use shapes/patterns in addition to colors
- High contrast mode option
- Player numbers always visible

### Keyboard Navigation
- All UI navigable by keyboard
- Focus indicators
- Escape to pause

### Visual Clarity
- Minimum text size 14px
- High contrast between ball and background
- Clear paddle boundaries
