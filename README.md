# Nexus Retro

Nexus Retro is a standalone multi-console desktop emulator shell built with Electron, React, Vite, Node.js, and a native N-API bridge contract. The project is organized for day-to-day work in VS Code: the renderer is modular, Electron services live under `electron/services`, and the main product folders line up with runtime needs like cores, ROMs, BIOS files, saves, states, screenshots, cache, and logs.

Supported systems:

- SNES: `.sfc`, `.smc`
- Nintendo 64: `.z64`, `.n64`, `.v64`
- Game Boy Advance: `.gba`
- Game Boy Color / Game Boy: `.gb`, `.gbc`

## Project Structure

```text
Helix Desktop/
├─ .vscode/            VS Code settings, tasks, launch configs, extensions
├─ electron/           Electron main process, preload, and desktop services
├─ src/
│  ├─ components/      Reusable UI pieces like cards, nav, panels, grids
│  ├─ pages/           Route-like screens for the shell
│  ├─ layouts/         Shared page shells such as MainLayout and GameLayout
│  ├─ systems/         Supported platform definitions and helpers
│  ├─ store/           Zustand store for shared renderer state
│  ├─ hooks/           Renderer orchestration hooks like useHelixController
│  ├─ utils/           UI formatters, logging, ROM scanner helpers, game utils
│  └─ styles/          App-wide styling
├─ native/             Native bridge source and build artifacts
├─ cores/              Hidden core binaries and version manifest
├─ roms/               Default ROM library folders by system
├─ bios/               User-supplied BIOS files
├─ saves/              Battery saves
├─ states/             Save states and resume states
├─ screenshots/        Captured and imported screenshots
├─ assets/             Branding, covers, and packaged UI assets
├─ config/             Settings, metadata, sessions, default config
├─ cache/              Library cache and installer temp data
├─ logs/               Runtime and installer logs
└─ legacy/helix-ai/    Archived older prototype code
```

## Key Files

- `package.json`: scripts for dev, build, verify, content install, and packaging.
- `vite.config.js`: Vite root and alias setup for the modular `src/` tree.
- `electron/main.js`: desktop startup, IPC wiring, service boot, error handling.
- `electron/preload.cjs`: safe renderer bridge.
- `electron/services/runtime-paths.js`: runtime directory creation and JSON seeds.
- `src/App.jsx`: slim renderer entry that maps store state to pages and layouts.
- `src/store/useHelixStore.js`: central app state.
- `src/hooks/useHelixController.js`: runtime actions and bootstrap orchestration.
- `src/systems/systems.js`: system ids, labels, extensions, BIOS expectations.
- `src/utils/romScanner.js`: readable ROM scan/filter/search helpers.

## Runtime

- Node.js: `24.14.1` LTS recommended
- npm: `11.11.0` recommended
- Repo helpers: `.nvmrc`, `.node-version`, `.npmrc`, and `scripts/check-runtime.mjs`

## Run

1. Install Node.js `24.14.1` LTS and npm `11.11.0`, or use `nvm use` if your shell supports `.nvmrc`.
2. Run `npm install`.
3. Run `npm run dev` for local development.
4. Run `npm run build` for a production renderer build.
5. Run `npm run package` for an unpacked desktop build.

## Navigation

- Add or change UI features under `src/components`, `src/pages`, and `src/layouts`.
- Add new renderer behavior under `src/hooks`, `src/store`, and `src/utils`.
- Add or extend emulator/runtime services under `electron/services`.
- Add or update supported systems in `src/systems/systems.js` and `config/emulatorConfig.json`.

## ROMs, BIOS, and Save Data

- Default ROM folders: `roms/snes`, `roms/n64`, `roms/gba`, `roms/gbc`
- Default BIOS folder: `bios/`
- Save files: `saves/`
- Save states: `states/`
- Screenshots: `screenshots/`

Nexus Retro only supports user-provided ROMs and legally obtained BIOS files.

## Verification

- `npm run build`
- `npm run verify:state`
- `npm run package`

## Known Limitations

- The native bridge contract is fully wired, but the shipped runtime still uses a diagnostic fallback instead of full Libretro execution.
- Core downloads are verified from official Libretro buildbot archives, but extraction still depends on local platform tooling.
- N64 remains the highest-risk system for a full core-integration finish.
