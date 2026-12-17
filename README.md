# Grand Theft Minecraft — Block City

An original, small-scope 3D open-world game about exploring, driving, collecting and building in a procedurally arranged block city. This project uses its own world, characters, interface and generated materials; it does not contain assets or music from other games.

## Play

Requirements: Node.js 22 or newer and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. To package the desktop app on Windows:

```powershell
npm ci
npm run dist:win
```

The Windows installer and portable ZIP are written to `release/`. The same build is available through **Actions → Build Windows game** or by pushing a `v*` tag, which publishes a GitHub Release.

## Controls

| Input | Action |
| --- | --- |
| WASD | Walk / drive |
| Mouse | Look around |
| Shift | Sprint |
| Space | Jump |
| E | Enter or leave a nearby vehicle |
| Left click | Collect a token or mine a block |
| Right click | Place the selected block on a surface |
| 1–4 / hotbar | Select a building material |
| Tab | Inventory |
| M | Enlarge the minimap |
| R | Toggle the original in-world radio indicator |
| Esc | Pause / resume |

## Current game

The playable vertical slice includes a procedurally arranged city and outer districts, a third-person player, drivable traffic and a patrol car, pedestrians, a three-stop job, collectable tokens, block mining and placement, a material inventory, wanted-level feedback, a minimap, day/night and clear/rain cycles, graphics quality controls, and local save/continue.

The world and game systems are intentionally a starter-scale release, not a claim to reproduce the breadth of a commercial open-world title. Large-scale authored missions, full vehicle collision simulation, NPC dialogue, property ownership, crafting recipes and a complete 15-vehicle roster are not implemented yet.

## Android APK

The Android package uses the same Three.js game with a landscape layout and touch controls: left joystick for movement, right-side drag for camera, plus jump, enter/exit vehicle, mine and place buttons.

```sh
npm ci
npm run android:sync
npm run dist:android
```

The signed-independent release APK is generated at `android/app/build/outputs/apk/release/app-release-unsigned.apk`. Install it on Android 8.0+ by enabling installation from the downloading app or by transferring it through a file manager.

## Development

```sh
npm run build
npm run desktop
npm run dist:win
```

Three.js renders the world; Vite builds the web game; Electron packages the same build for desktop. Saves stay in the local browser/Electron storage and are not uploaded.
