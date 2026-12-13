<div align="center">

<img src="docs/automation-studio-icon.svg" alt="Automation Studio Icon" width="76" height="76" />

# Automation Studio

**Industrial IEC 61131-3 & MELSEC iQ-F Ladder IDE, Interactive 3D Mitsubishi FX5U-32MR/ES PLC Twin, and Modular 3D Factory I/O Simulation Environment**

<p>
  <img src="https://img.shields.io/badge/PLC_Target-Mitsubishi_FX5U--32MR%2FES-0265B8?style=for-the-badge&logo=mitsubishielectric&logoColor=white" alt="Mitsubishi FX5U-32MR/ES" />
  <img src="https://img.shields.io/badge/Standard-IEC_61131--3_%2F_GX_Works3-0F172A?style=for-the-badge" alt="IEC 61131-3" />
  <img src="https://img.shields.io/badge/React-19.0-61DAFB?style=for-the-badge&logo=react&logoColor=0F172A" alt="React 19" />
  <img src="https://img.shields.io/badge/Three.js-0.187-000000?style=for-the-badge&logo=threedotjs&logoColor=white" alt="Three.js" />
  <img src="https://img.shields.io/badge/TypeScript-7.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/SQLite_%2B_Drizzle_ORM-C5F74F?style=for-the-badge&logo=sqlite&logoColor=0F172A" alt="SQLite Drizzle" />
  <img src="https://img.shields.io/badge/Express-4.21-334155?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
</p>

</div>

---

## Overview

**Automation Studio** unifies real-time PLC ladder logic design, interactive 3D hardware terminal simulation, and physics-driven 3D Factory I/O plants inside a single browser workspace. Every rung executed by the cyclic scan engine drives real I/O states on the 3D **Mitsubishi FX5U-32MR/ES** terminal twin (octal `X0–X17` / `Y0–Y17`, staggered two-tier screw blocks, live `PWR/ERR/P.RUN/RD/SD` LEDs) and actuates multi-station 3D factory machinery in real time.

### Platform Highlights

- **Real Cyclic PLC Scan Engine (`src/engine/plcEngine.ts`)**: Deterministic execution of **97 IEC 61131-3 & FX5U instructions** across Contacts & Special Relays (`SM400`/`SM402`/`SM412`), Coils & Master Control (`MC`/`MCR`/`ZRST`), Timers/Counters/32-bit HSC (`TON`, `TONH`, `TONR`, `TOF`, `TP`, `CTU`, `CTD`, `CTUD`, `DHSC`), 16/32-bit Math & Compares (`ADD`..`LIMIT`, `MEAN`, `SUM`, `CMP`, `ZCP`), Shift/Rotate/Data (`MOV`, `DMOV`, `BMOV`, `FMOV`, `SFTL`, `SFTR`, `WSFR`, `BCD`, `BIN`, `DECO`, `ENCO`), and FX5U Analog/Motion/Comms (`SCL`, `SCL2`, `RAMP`, `PID`, `RD3A`, `WR3A`, `SPD`, `PLSY`, `PLSR`, `DRVI`, `DRVA`, `ZRN`, `PWM`, `ADPRW`, `IVCK`, `IVDR`, `SPSOCSND`, `SPSOCRCV`, `CCLINK`).
- **Accurate 3D Mitsubishi FX5U-32MR/ES Digital Twin (`src/plc3d/PlcFx5uBuilder.ts`)**: Exact `150 × 90 × 83 mm` proportions, physical two-tier staggered terminal blocks (`⏚, S/S, 0V, X0..16, L, N, 24V, 1..17` Rear IN and `Y0..16, COM0..COM3, 1..17` Front OUT), interactive screw terminals for bit toggling/inspection, and live indicator LEDs.
- **Modular 3D Factory I/O Extensions (`src/factory/`)**: Six built-in industrial plants—*Control Bench & 3-Phase Motor Rig*, *Sorting & Dosing Plant 3D*, *Bottling & Cap Inspection Line 3D*, *Gantry Pick & Place Palletizer 3D*, *PID Reactor & Process Tank 3D*, and *Rotary Index & Stamping Press 3D*—plus dynamic Knowledge Graph 3D scene synthesis and bidirectional Factory I/O JSON import/export.
- **Multimodal Automation AI Copilot (`src/components/AiCopilotModal.tsx` & `server.ts`)**: Generates executable FX5U ladder logic, octal pin assignments, and custom 3D Factory I/O Knowledge Graph layouts (including discrete pushbuttons/lamps, motor benches, and conveyor lines) from text prompts or live IDE screen captures, verified by a 3-layer engineering validator (`src/engine/copilotValidator.ts`).
- **Extensible Hardware & Custom Blocks**: Switch seamlessly between `FX5U-32MR/ES`, `FX5U-64MR/ES`, `Siemens S7-1200 CPU 1214C`, or user-defined custom PLC hardware profiles & custom ladder function blocks.
- **Workspace Hub & SQLite Persistence**: Includes **20 pre-engineered factory preset projects** (Basic → Intermediate → Advanced) plus authenticated project storage backed by SQLite + Drizzle ORM.

---

## Screenshots

### Main Engineering IDE — Ladder Editor, FX5U-32MR/ES 3D Twin & Factory Plant

<p align="center">
  <img src="docs/Screenshot_2026-12-13_133634.png" alt="Automation Studio Main IDE Workspace" width="100%" />
</p>

### Multi-Plant 3D Simulation & Workspace Hub (2×2 Gallery)

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/Screenshot_2026-12-13_133804.png" alt="Gantry Pick and Place Palletizer 3D" width="100%" />
      <br />
      <sub><strong>07 · Gantry Pick &amp; Place Palletizer 3D</strong> — Multi-step latched sequence &amp; pallet stacking</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/Screenshot_2026-12-13_133828.png" alt="High-Speed Bottling and Cap Inspection Line 3D" width="100%" />
      <br />
      <sub><strong>06 · High-Speed Bottling &amp; Cap Inspection</strong> — <code>TP</code> fill pulse, <code>TOF</code> reject &amp; <code>SPD</code> density</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/Screenshot_2026-12-13_133716.png" alt="PID Reactor and Process Tank 3D" width="100%" />
      <br />
      <sub><strong>08 · PID Reactor &amp; Process Tank 3D</strong> — Built-in 12-bit <code>SCL</code> + closed-loop <code>PID</code> level control</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/Screenshot_2026-12-13_132746.png" alt="Project Workspace Hub and Factory Presets" width="100%" />
      <br />
      <sub><strong>Project Workspace Hub</strong> — SQLite cloud saves &amp; 20 pre-engineered FX5U factory templates</sub>
    </td>
  </tr>
</table>

### Multimodal Automation AI Copilot — Ladder, FX5U Pins & 3D Knowledge Graph Synthesis

<p align="center">
  <img src="docs/AI_Copilot_Lamp_OnOff_Demo.png" alt="Automation AI Copilot 3D Panel and 3-Wire Latching Ladder Demo" width="100%" />
  <br />
  <sub><strong>AI Copilot End-to-End Generation</strong> — Natural-language prompt producing a validated 3-wire Start/Stop latching ladder, live FX5U-32MR/ES terminal mapping, and interactive 3D discrete pushbutton/pilot-lamp console</sub>
</p>

---

## Project Structure

```text
automation-studio/
├── docs/                                # Documentation screenshots & visual assets
│   ├── automation-studio-icon.svg       # Official Automation Studio emblem icon
│   ├── Screenshot_2026-12-13_133634.png # Main IDE workspace screenshot
│   ├── Screenshot_2026-12-13_133804.png # Gantry Pick & Place 3D cell
│   ├── Screenshot_2026-12-13_133828.png # Bottling & Cap Inspection 3D line
│   ├── Screenshot_2026-12-13_133716.png # PID Reactor & Process Tank 3D
│   ├── Screenshot_2026-12-13_132746.png # Workspace Hub & 20 Factory Presets
│   └── AI_Copilot_Lamp_OnOff_Demo.png   # AI Copilot 3D Panel & 3-Wire Ladder demo
├── public/
│   └── favicon.svg                      # Two-color Automation Studio brand icon
├── src/
│   ├── components/
│   │   ├── AiCopilotModal.tsx           # Multimodal AI Copilot chat, capture & proposal apply UI
│   │   ├── AuthProjectModal.tsx         # Engineer authentication & SQLite save/load modal
│   │   ├── AutomationStudioLogo.tsx     # Minimal 2-color SVG brand mark
│   │   ├── CustomBuilderModal.tsx       # Custom PLC profile & custom ladder block creator
│   │   ├── Factory3DViewport.tsx        # Three.js viewport + direct 3D pushbutton raycasting
│   │   ├── InspectorSidebar.tsx         # Device inspector, operand editor & Factory I/O tag map
│   │   ├── LadderCanvas.tsx             # Precision GX Works3 / IEC 61131-3 Ladder canvas
│   │   ├── Plc3DViewport.tsx            # Interactive Three.js viewport & camera presets for PLC
│   │   └── WorkspaceHub.tsx             # Project Hub landing view + 20 preset templates
│   ├── db/
│   │   ├── index.ts                     # better-sqlite3 + Drizzle ORM initialization
│   │   └── schema.ts                    # SQLite tables: users, sessions, projects, custom_plc_profiles
│   ├── engine/
│   │   ├── copilotValidator.ts          # 3-layer Copilot verifier (Ladder, FX5U Pins, 3D Graph)
│   │   ├── defaultProject.ts            # Default Sorting & Dosing FX5U project factory
│   │   ├── instructionRegistry.ts       # 97 IEC / FX5U instruction definitions & toolbox metadata
│   │   ├── ladderTypes.ts               # Core AST, opcode, diagnostic & runtime snapshot types
│   │   ├── plcEngine.ts                 # Compiler verifier & cyclic PLC scan engine
│   │   ├── plcProfiles.ts               # Modular PLC profiles (FX5U-32MR/ES, 64MR/ES, S7-1214C)
│   │   └── presetProjects.ts            # 20 Basic → Advanced factory automation preset projects
│   ├── factory/
│   │   ├── bottlingLinePlant.ts         # Bottling & Cap Inspection 3D plant extension
│   │   ├── controlBenchPlant.ts         # Control Bench & 3-Phase Motor Rig 3D plant extension
│   │   ├── customSceneFactory.ts        # Dynamic Knowledge Graph 3D panel & plant synthesizer
│   │   ├── factoryKnowledgeGraph.ts     # Component catalog, I/O tag derivation & graph normalizer
│   │   ├── factoryRegistry.ts           # Modular Factory I/O plant extension registry
│   │   ├── factoryTypes.ts              # Shared FactoryPlantExtension & I/O contract interfaces
│   │   ├── pickPlacePlant.ts            # Gantry Pick & Place Palletizer 3D plant extension
│   │   ├── processTankPlant.ts          # PID Reactor & Process Tank 3D plant extension
│   │   ├── rotaryIndexPlant.ts          # Rotary Index & Stamping Press 3D plant extension
│   │   └── sortingDosingPlant.ts        # Sorting & Dosing Conveyor 3D plant extension
│   ├── plc3d/
│   │   └── PlcFx5uBuilder.ts            # Parametric 3D hardware twin & staggered terminal builder
│   ├── utils/
│   │   └── screenCapture.ts             # Ladder PNG & 3D viewport capture helpers for AI Copilot
│   ├── App.tsx                          # IDE layout shell, scan loop & I/O tag orchestrator
│   ├── index.css                        # Tailwind CSS v4 design tokens & precision grid theme
│   └── main.tsx                         # React DOM entry point
├── drizzle.config.ts                    # Drizzle Kit SQLite schema configuration
├── index.html                           # HTML entry & metadata
├── package.json                         # Dependencies and build/runtime scripts
├── server.ts                            # Express API (auth, projects, Gemini Copilot) + Vite/dist host
├── tsconfig.json                        # TypeScript compiler configuration
└── vite.config.ts                       # Vite bundler & Tailwind v4 plugin setup
```

---

## System Architecture

```mermaid
flowchart LR
    subgraph UI["Frontend IDE (React 19 + TypeScript + Tailwind v4)"]
        HUB["Workspace Hub\n20 Factory Presets"]
        LD["Ladder Editor\n97 Opcodes + Branching"]
        INSP["Inspector & Tag Map\nFactory I/O JSON"]
        PLC3D["Three.js PLC Twin\nFX5U-32MR/ES 2-Tier Pins"]
        FAC3D["Three.js Factory I/O\nModular Plant Extensions"]
    end

    subgraph CORE["Deterministic PLC Core (35ms Scan Loop)"]
        VER["Ladder Verifier\nOctal/Decimal + Coil Checks"]
        ENG["PlcRuntimeEngine\nBits · Timers · Counters · PID · Motion"]
        TAG["Dynamic Tag Router\nFactory I/O ↔ PLC Address"]
    end

    subgraph BACKEND["Backend API & Persistence (Express + SQLite)"]
        AUTH["scrypt Auth + SHA-256 Sessions\nBearer Token Memory Store"]
        ORM["Drizzle ORM\nbetter-sqlite3 WAL"]
        DB[("SQLite DB\nusers · sessions · projects · custom_plc_profiles")]
    end

    HUB --> LD
    LD --> VER
    LD --> ENG
    INSP <--> TAG
    ENG <-->|"Y0–Y17, D10, C/T"| PLC3D
    PLC3D -->|"Screw Click / RUN-STOP"| ENG
    ENG <-->|"Coils & Registers"| TAG
    TAG <-->|"Actuators / Photoeyes / Analog AI"| FAC3D
    UI <-->|"REST JSON + Bearer Auth"| AUTH
    AUTH --> ORM --> DB
```

### Key Architectural Layers

1. **Modular PLC Hardware Layer (`plcProfiles.ts` & `PlcFx5uBuilder.ts`)**: PLC models are data-driven specifications (`inputPins`, `outputPins`, addressing base `octal`/`decimal`, special registers). Switching PLC targets or creating a custom PLC profile automatically remaps rung operands and reconstructs the 3D chassis & terminal layout.
2. **IEC 61131-3 / MELSEC Ladder AST & Scan Engine (`ladderTypes.ts` & `plcEngine.ts`)**: Rungs store structured series/parallel branch AST nodes (`LadderChainItem[]`), verified statically (`verifyLadderProgram`) and executed cyclically (`PlcRuntimeEngine.stepScan`) with real rising/falling edge memory, `100ms`/`10ms` timer accumulators, retentive timers, high-speed counters, bitwise/shift registers, and closed-loop PID state.
3. **Extensible Factory I/O Driver Layer (`factoryTypes.ts` & `factoryRegistry.ts`)**: Every 3D factory scene implements `FactoryPlantExtension` (`ioTags`, `cameraPresets`, `createScene`) and communicates strictly through logical I/O tags (`tagMap`), making scenes interchangeable and compatible with Factory I/O JSON tag map imports/exports.
4. **Express + SQLite Backend (`server.ts` & `src/db/`)**: Serves the Vite middleware in development or static `dist/` bundle in production, and exposes authenticated `/api/projects` and `/api/plc-profiles` endpoints secured by Node `crypto.scryptSync` password hashing and `timingSafeEqual` token verification.

---

## Tech Stack

| Layer | Technology | Version / Role |
| :--- | :--- | :--- |
| **Frontend UI** | React + TypeScript | `react ^19.0.1`, `typescript ^7.0.2` |
| **Styling & Motion** | Tailwind CSS v4 + Lucide + Motion | `@tailwindcss/vite ^4.3.3`, `lucide-react ^0.546.0`, `motion ^12.23.24` |
| **3D Engine** | Three.js | `three ^0.187.0` (`OrbitControls`, procedural canvas textures, raycasting) |
| **Backend Server** | Node.js + Express | `express ^4.21.2`, `tsx ^4.21.0` |
| **Database & ORM** | SQLite + Drizzle ORM | `better-sqlite3 ^13.2.0`, `drizzle-orm ^0.45.4` |
| **Bundler** | Vite | `vite ^8.3.0` |

---

## How to Build

### Prerequisites

- **Node.js** `>= 20.x` (with native TypeScript / `tsx` runtime support)
- **npm** `>= 10.x`

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` if needed:

```bash
cp .env.example .env
```

Optional environment variables:

```env
PORT=3000
DATABASE_PATH=./data/automation_studio.db
```

> **Note:** On startup, `src/db/index.ts` automatically creates `./data/` and initializes the SQLite schema (`users`, `sessions`, `projects`, `custom_plc_profiles`) if it does not yet exist.

### 3. Type-Check & Lint

```bash
npm run lint
```

### 4. Run Development Server

Starts Express (`server.ts`) with Vite HMR middleware mounted on port `3000`:

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

### 5. Build for Production

Compiles the optimized client bundle into `dist/`:

```bash
npm run build
```

---

## How to Deploy

### Option A: Single-Service Node.js Deployment (Recommended)

`server.ts` serves both the `/api/*` SQLite endpoints and the compiled `dist/` frontend from port `3000` when `NODE_ENV=production`.

```bash
# 1. Install production + build dependencies and compile frontend
npm ci
npm run lint
npm run build

# 2. Launch production server
NODE_ENV=production PORT=3000 npm start
```

Verify healthcheck endpoint:

```bash
curl -fsS http://127.0.0.1:3000/api/health
# -> {"ok":true,"app":"Automation Studio"}
```

### Option B: Cloud Run / Docker Container Deployment

1. Expose port `3000` (`PORT=3000`) and set `NODE_ENV=production`.
2. Mount a persistent disk volume at `/app/data` (or point `DATABASE_PATH` to your mounted volume path) so SQLite project workspaces, custom PLC profiles, and user accounts persist across container restarts.
3. Place the service behind an HTTPS reverse proxy (Nginx, Caddy, or Cloud Load Balancer). `server.ts` already configures `app.set('trust proxy', 1)`.
