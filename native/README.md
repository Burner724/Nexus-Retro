# Native Bridge

`helix_retro_bridge.cc` exposes the runtime contract Nexus Retro uses from Electron:

- core load and unload
- ROM load
- frame stepping
- frame buffer reads
- input events
- save state persistence
- runtime status reporting

The bridge is intentionally beginner-readable and does not yet bind a full Libretro or SDL2 execution path. That lets the desktop app ship with a real N-API integration point now, while keeping the next phase focused on swapping the diagnostic renderer for actual emulator-core plumbing.
