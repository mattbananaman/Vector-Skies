# Headless Blender + Rust MCP 3D Asset Pipeline (PoC)

This folder shows how to pair a **Headless Blender** build script (optionally orchestrated by a **Rust MCP server**) with **Vector Skies'** new Three.js PBR renderer (`src/render/pbrRenderer.js`), while keeping the game 100% playable as static files on **GitHub Pages**.

## Architecture

```text
AI Agent ──(MCP)──▶ Rust MCP Server (queue, mesh QA, LOD/Draco compression)
                        │
                        ▼
               Headless Blender (`blender --background --python ...`)
               ├─ Sculpt smooth stealth fuselage, wings & 2D nozzles
               ├─ Bake PBR textures (Albedo, Normal, Metallic/Roughness, AO)
               └─ Export compressed glTF -> assets/models/<aircraftId>.glb
                        │
                        ▼
               Vector Skies (`src/render/pbrRenderer.js` via Three.js GLTFLoader)
```

## Quick Start (Once Blender 4.x+ Is Installed)

Run headless Blender from the `Vector Skies` folder:

```powershell
blender --background --python tools/blender-pipeline/build_f22_glb.py -- --output "assets/models/f22.glb"
```

As soon as `assets/models/f22.glb` exists, **Vector Skies** automatically detects and renders the high-detail Blender `.glb` model inside the **Main Menu** and **Hangar** Three.js PBR showcase (with automatic fallback to the procedural PBR model for any plane that doesn't have a `.glb` file yet).

## Wiring a Rust MCP Server

A Rust MCP server can expose a single tool such as `build_aircraft_glb(aircraft_id, output_path)` that:
1. Validates `aircraft_id` against an allowlist (preventing path traversal / shell injection).
2. Spawns `blender --background --python tools/blender-pipeline/build_<id>_glb.py -- --output assets/models/<id>.glb` via `std::process::Command` (no shell interpolation).
3. Verifies output `.glb` triangle budget (`<= 35k` tris for desktop, `<= 12k` tris for mobile LOD) and file size (`<= 2 MB`).
4. Returns the generated file path and mesh stats back to the agent.
