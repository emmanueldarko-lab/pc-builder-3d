# PC BUILDER 3D

A realistic 3D computer assembly, hardware simulation, compatibility checking and intelligent troubleshooting web application.

Assemble a desktop PC component by component in an interactive 3D workspace, connect every cable port by port, run a Power-On Self-Test (POST), inspect the BIOS, boot a simulated operating system, diagnose faults with a deterministic rules engine, and download a scored build report as a PDF.

---

## Table of contents

1. [Features](#features)
2. [Assembly modes](#assembly-modes)
3. [Guided 3D workshop](#guided-3d-workshop)
4. [Architecture](#architecture)
5. [Repository layout](#repository-layout)
6. [Prerequisites](#prerequisites)
7. [Installation](#installation)
8. [Configuration](#configuration)
9. [Running the application](#running-the-application)
10. [Running the tests](#running-the-tests)
11. [Building for production](#building-for-production)
12. [Deployment](#deployment)
13. [Using the simulator](#using-the-simulator)
14. [Simulation engines](#simulation-engines)
15. [API overview](#api-overview)
16. [Security](#security)
17. [Default accounts](#default-accounts)
18. [Known limitations and design notes](#known-limitations-and-design-notes)

---

## Features

| Area | What it does |
| --- | --- |
| **Guided 3D workshop** | `/builder` opens as a full-screen engineering workshop, not a dashboard: top bar (project, mode, progress, Save/Undo/Redo/Settings/Exit), grouped hardware inventory on the left, the interactive 3D workspace in the centre, step instructions and diagnostics on the right, and step navigation with live stats at the bottom. Four workshops and 40 guided steps walk through the complete build, with a 3D highlight, mounting-point rings and labelled port markers for every step. |
| **3D workspace** | React Three Fiber / Three.js scene with an orbit camera, camera presets (perspective, bench, internal, close-up, front, top, desk), open/close case, transparent case, transparent board, exploded view, component labels, mount highlights, pick-up / rotate / place / remove interactions. |
| **Hardware library** | 75 components across 16 categories: cases, motherboards, CPUs, coolers, RAM, GPUs, PSUs, storage, fans, thermal paste, monitors, keyboards, mice, speakers, networking and USB storage. Structured specs drive every engine. |
| **Compatibility checker** | 21 rules returning `COMPATIBLE` / `WARNING` / `INCOMPATIBLE` / `UNKNOWN` with a message, evidence and suggested alternatives. |
| **Power estimator** | Per-component typical and peak wattage, 1.3 safety factor, recommended PSU size, headroom and PSU connector availability. |
| **Cable engine** | 20 cable types (24-pin ATX, EPS, PCIe, 12V-2x6, SATA power/data, front-panel power/reset/LEDs, CPU fan, pump, case fans, front USB/audio, HDMI, DisplayPort, USB, 3.5 mm audio, Ethernet) with port-level validation. |
| **POST simulator** | 8-stage Power-On Self-Test from power initialisation to the POST result, with per-stage checks, BIOS/UEFI summary, boot-device detection and a simulated OS desktop (system info, file manager, hardware monitor, device manager, settings). |
| **Diagnostics** | Deterministic fault codes (`PWR-*`, `MB-*`, `CPU-*`, `RAM-*`, `GPU-*`, `STOR-*`, `COOL-*`, `PER-*`) with severity, cause, evidence, repair steps, 3D location, **Locate problem in 3D** and **Test again** verification. |
| **Thermal simulation** | Estimated CPU/GPU temperatures, cooler capacity vs. CPU TDP, thermal paste, case airflow score. |
| **Learning Centre** | 14 lessons with sections, key terms and multiple-choice quizzes; progress saved per user. |
| **Challenges** | 5 structured tasks (basic desktop, gaming build, fix a broken computer, cable management, compatibility challenge) with conditions, optional time limits, scoring and completion history. |
| **Builds & reports** | Save, rename, duplicate, delete and compare builds. Reports cover hardware, cost, compatibility, power, cooling, cables, POST, boot, diagnostics and a 0–100 score, downloadable as PDF. |
| **Administration** | Role-protected dashboard: statistics, user role management, hardware catalogue CRUD, GLB/glTF model and image upload, lesson and challenge publishing. |

---

## Assembly modes

**Practice Mode** — full manual assembly.

- No automatic alignment, snapping, cable routing or compatibility hints.
- Components must be oriented correctly (rotate with `R`) and placed on the right mounting point by hand.
- Wrong orientation is rejected, never auto-corrected.
- Step highlights (mounting rings, port markers, beacon) show *where* a part or cable goes — they never install or connect anything by themselves.
- Mistakes, connection errors, compatibility errors and time are recorded and scored out of 100.

**Advanced Mode** — hybrid guided assembly.

- Six toggleable assistance options: installation guidance, automatic alignment, automatic snapping, cable guidance, compatibility warnings and troubleshooting assistance.
- When automatic alignment / snapping are on, held parts align to the mounting point and the click-to-place tolerance widens.
- Assistance never bypasses a hardware safety rule: incompatible or invalid installations are still rejected by the server.

---

## Guided 3D workshop

Opening **PC Builder** (`/builder`) takes you straight into the 3D workshop. The layout follows a physical workstation:

| Region | Contents |
| --- | --- |
| **Top bar** | PC BUILDER 3D logo, current project name, Practice / Advanced chip, assembly progress bar with `n/40 steps`, **Save**, **Undo (n)**, **Redo (n)**, **Settings**, **Exit workshop** (back to the dashboard). |
| **Left sidebar** | Hardware inventory grouped into 13 filter tabs — CPUs, Motherboards, RAM, GPUs, Storage, Power supplies, Cooling systems, Fans, Cables, Cases, Tools, External peripherals — with counts, search, "Needed now" highlights for the current step, cable connect buttons and a list of connected cables. |
| **Centre** | The interactive 3D workspace: antistatic mat, open/closed case, motherboard, installed parts, cable curves, highlight beacon, mounting rings, port markers, labels, plus the station toolbar (6 stations, 7 camera presets, inspection toggles, **Diagnose**, **Power on**). |
| **Right sidebar** | Tabs **Instructions / Component / Diagnostics**. Instructions shows the step title, short + detailed instructions, validation status, confirm / locate actions, error feedback, the part or cables needed, and help blocks (correct installation location, technical information, safety precautions, common mistakes), followed by the workshop checklist. Component shows specs, compatibility, required connections, power draw, guidance and removal. Diagnostics lists issues, POST diagnostics with solutions, compatibility warnings and missing cables. |
| **Bottom bar** | **Previous step** / **Next step**, current task with workshop progress, completed / pending / incorrect attempts / assembly score, and status chips (PSU, POST, cables, incompatible parts). |

### The four workshops (40 steps)

| # | Workshop | Steps | What you do |
| --- | --- | --- | --- |
| 1 | **Motherboard Assembly** (Assembly bench) | 10 | Prepare the workstation (install the case on the bench), prepare the motherboard, install the CPU, lock the socket lever, install RAM, install the M.2 SSD, apply thermal paste, install the CPU cooler, connect the CPU fan, inspect and confirm. |
| 2 | **Computer Case Assembly** (Main PC Case Assembly Area) | 14 | Inspect the case, check the standoffs, install and secure the motherboard, install the PSU, connect the 24-pin ATX and 8-pin EPS cables, connect the front-panel power switch, install storage, install the GPU, install case fans, connect the remaining cables (GPU PCIe power, case fan, optional front USB / audio / LEDs), manage cables, close the case. |
| 3 | **External Connections** (External Connections Area) | 7 | Position the monitor, connect HDMI or DisplayPort, connect the keyboard and mouse (place + USB cable), connect power and switch the PSU rocker on, inspect all connections, power on. |
| 4 | **Startup and Testing** (Power-On Testing Station) | 9 | Initiate power, motherboard / CPU / RAM / GPU / storage checks, run POST, enter the BIOS (opens the BIOS & POST simulator), simulate the operating-system boot. |

### The six stations

Each station is a separate environment with its own camera framing and focus: **Assembly bench**, **Case assembly**, **Cable management**, **External connections**, **Power-on testing** and the **Troubleshooting lab**. Switching stations keeps the build state; the guide automatically moves to the station of the next unfinished workshop.

### Step highlights, validation and error feedback

- Every step highlights its area in 3D: a pulsing beacon, mounting-point rings for the part to install, or labelled glowing port markers for a cable step (rendered on top of the case so hidden headers stay visible).
- A step is completed only when the backend state proves it (part installed in a valid slot, cable connected, case closed, POST passed, confirmation recorded). Confirmation steps ("Lock the socket lever", "Tighten the mounting screws", "Confirm cable routing", "Mark BIOS reviewed", …) are stored in `state.guide.confirmed`.
- Rejected actions are explained specifically: the right panel shows an error card with the error code, the affected component, the reason, **how to fix it**, **Highlight area in 3D** and **Try again**; the toast repeats the message above the bottom bar. Errors stay until dismissed or retried.
- `state.guide` (`{ confirmed, stages, postResult, boot }`) is stored inside the build state, so no backend schema change is required and progress survives reloads.

### Progress, scoring and persistence

- Current stage, completed / pending steps, incorrect attempts, compatibility warnings, missing cables, assembly score and overall completion % are shown live in the bottom bar and right panel.
- Assembly score = `max(0, 100 − mistakes × 4 − connection errors × 3)`.
- Every change is autosaved to the build on the server; **Save** writes an explicit checkpoint; **Undo / Redo** (also `Ctrl+Z`, `Ctrl+Shift+Z` / `Ctrl+Y`) step through full-state snapshots.
- Reopening `/builder` resumes the last build at the station and step of the next unfinished task (or the final step with a completion summary when all 40 steps are done).
- A fresh practice build with a deliberately wrong attempt (e.g. DDR4 RAM on a DDR5 board) is rejected with an explanation, counts one mistake and lowers the score to 96.

---

## Architecture

```
┌────────────────────────────┐        HTTP/JSON        ┌──────────────────────────────┐
│  Frontend (React + Vite)   │  ───────────────────▶   │  Backend (FastAPI)           │
│  React Three Fiber scene   │   /api/*  (JWT)         │  REST API + JWT auth         │
│  Zustand stores            │  ◀───────────────────   │  SQLAlchemy ORM              │
│  Tailwind CSS              │                         │  Deterministic engines       │
└────────────────────────────┘                         └──────────────┬───────────────┘
                                                                       │
                                                        ┌──────────────▼───────────────┐
                                                        │ SQLite (default) / PostgreSQL │
                                                        │ uploads/ (models, images)     │
                                                        └──────────────────────────────┘
```

The backend is the single source of truth. Every rule — installation validation, compatibility, power, cables, thermals, diagnostics, POST, challenge evaluation and scoring — lives in pure Python functions under `backend/app/services/` that take the build state plus the hardware catalogue. The frontend mirrors the port capabilities and slot geometry for the 3D scene, but all decisions are validated server-side.

### Technology stack

- **Frontend:** React 18, TypeScript 5.7, Vite 6, Tailwind CSS 4, React Three Fiber 8, `@react-three/drei`, Three.js 0.170, Zustand 5, React Router 6, Vitest + Testing Library.
- **Backend:** Python 3.11+, FastAPI 0.115, Pydantic 2, SQLAlchemy 2, Uvicorn, PyJWT-free HS256 JWT implementation, PBKDF2-SHA256 password hashing, pytest + httpx.
- **Database:** SQLite by default; any SQLAlchemy-compatible database (e.g. PostgreSQL) via `DATABASE_URL`.

---

## Repository layout

```
Computer Assembly Simulation/
├── README.md
├── vercel.json                 # Vercel Services: frontend (Vite) + backend (FastAPI) + rewrites
├── .vercelignore               # keeps the local venv, DB, uploads and reference clone out of deploys
├── backend/
│   ├── .env.example            # environment template
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py             # FastAPI application, CORS, error handlers, routers
│   │   ├── core/               # config.py, security.py (JWT, hashing, RBAC, rate limiter)
│   │   ├── database/           # connection.py, seed.py
│   │   ├── models/             # SQLAlchemy models
│   │   ├── schemas/            # Pydantic request models
│   │   ├── api/                # auth, hardware, builds, compatibility, challenges, learning, admin
│   │   └── services/           # catalog, state, assembly, cable, power, compatibility,
│   │                           # thermal, diagnostic, post, challenge, report, pdf
│   ├── tests/                  # test_engines.py (rules) and test_api.py (end-to-end)
│   └── uploads/                # uploaded models and images (created at runtime)
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── vite.config.ts
    ├── tsconfig.json
    └── src/
        ├── main.tsx, App.tsx, index.css, types.ts
        ├── components/         # Shell (full-bleed workshop route), PostOverlay, ui primitives
        │   └── workshop/       # WorkshopChrome (top bar, toolbar, bottom bar),
        │                       # InventorySidebar, GuidePanel
        ├── data/workshops.ts   # guided plan: 4 workshops, 40 steps, confirmations
        ├── hooks/              # useActiveBuild
        ├── lib/api.ts          # fetch wrapper, auth token, formatting
        ├── lib/guide.ts        # guide context, step evaluation, score, neighbours
        ├── lib/format.ts       # spec lines, category labels
        ├── stores/             # authStore, simulationStore (Zustand: build + guide + undo/redo)
        ├── three/              # layout.ts (geometry, ports, cameras), AssemblyScene.tsx (3D scene)
        ├── pages/              # Dashboard, Builder (3D workshop), HardwareLibrary, Compatibility,
        │                       # CableManagement, TestingLab, Troubleshooting, Learning,
        │                       # Challenges, MyBuilds, Reports, Settings, Admin, Login
        └── test/               # Vitest setup and tests (api, layout, stores, guide, components)
```

---

## Prerequisites

- **Node.js 20+** and npm 10+
- **Python 3.11+**
- A modern desktop browser with WebGL 2 (Chrome, Edge, Firefox, Safari)

---

## Installation

### 1. Backend

```bash
cd backend
python -m venv .venv

# Windows (PowerShell / Git Bash)
./.venv/Scripts/python.exe -m pip install -r requirements.txt

# macOS / Linux
# source .venv/bin/activate && pip install -r requirements.txt
```

Optional: copy `backend/.env.example` to `backend/.env` and adjust values. The file is loaded automatically on start; real environment variables take precedence.

The SQLite database `backend/pcbuilder.db` is created and seeded automatically on first start (hardware catalogue, lessons, challenges, bootstrap administrator).

### 2. Frontend

```bash
cd frontend
npm install
```

Optional: copy `frontend/.env.example` to `frontend/.env` if the API does not run on `http://localhost:8000`.

---

## Configuration

### Backend environment variables

| Variable | Default | Description |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///backend/pcbuilder.db` | SQLAlchemy connection string. Example PostgreSQL: `postgresql+psycopg://user:pass@localhost:5432/pcbuilder`. |
| `JWT_SECRET` | `dev-secret-change-me-in-production` | HMAC key for access tokens. **Change in production.** |
| `JWT_EXPIRE_MINUTES` | `1440` | Token lifetime in minutes. |
| `APP_ENV` | `development` | `production` disables echoing password-reset tokens in API responses. |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed origins. |
| `ADMIN_EMAIL` | `admin@pcbuilder.local` | Bootstrap administrator e-mail. |
| `ADMIN_PASSWORD` | `Admin#12345` | Bootstrap administrator password. **Change in production.** |
| `UPLOAD_DIR` | `backend/uploads` | Folder for uploaded models and images. |
| `MAX_UPLOAD_MB` | `20` | Maximum upload size. |

### Frontend environment variables

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_URL` | *(empty)* | Backend origin. Leave empty in development to use the Vite proxy (`/api` and `/uploads` → `http://localhost:8000`). |
| `VITE_PROXY_TARGET` | `http://localhost:8000` | Dev-server proxy target. Change it when the API runs on a different port or host. |

---

## Running the application

Open two terminals.

**Terminal 1 — API** (http://localhost:8000):

```bash
cd backend
./.venv/Scripts/python.exe -m uvicorn app.main:app --reload --port 8000
```

**Terminal 2 — web app** (http://localhost:5173):

```bash
cd frontend
npm run dev
```

Open http://localhost:5173, sign in or create an account, then choose **PC Builder** in the sidebar.

Interactive API documentation is available at http://localhost:8000/docs while the backend runs.

> **Port already in use?** If another program occupies port 8000, start the API on a free port (e.g. `--port 8010`) and start the frontend with `VITE_PROXY_TARGET=http://localhost:8010 npm run dev` (in PowerShell: `$env:VITE_PROXY_TARGET="http://localhost:8010"; npm run dev`).

---

## Running the tests

**Backend** — 29 pytest tests covering every engine rule (compatibility, power, cables, assembly, POST, diagnostics, challenges, reports, external peripherals, Mini-ITX builds) and the end-to-end API flow:

```bash
cd backend
./.venv/Scripts/python.exe -m pytest -q
```

**Frontend** — 41 Vitest tests (API client, 3D layout helpers, Zustand stores, guided workshop plan, UI primitives and the sign-in page) plus a strict type check:

```bash
cd frontend
npm run typecheck
npm test
```

---

## Building for production

```bash
cd frontend
npm run build      # type check + production bundle in frontend/dist
npm run preview    # serve the built bundle locally on http://localhost:4173
```

The backend needs no build step. Run it with a production ASGI server:

```bash
cd backend
./.venv/Scripts/python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 2
```

---

## Deployment

### Vercel (this repository's live setup)

- **Live site:** https://pc-builder-3d-two.vercel.app
- **GitHub repository:** https://github.com/emmanueldarko-lab/pc-builder-3d (connected to the Vercel project, so every push to `main` redeploys production)

The root `vercel.json` uses [Vercel Services](https://vercel.com/docs/services) to build and serve both halves as one project on one domain:

| Service | Root | Runtime | Configuration |
| --- | --- | --- | --- |
| `frontend` | `frontend/` | Vite static build | `npm ci`, `npm run build`, output `dist/`; service rewrite sends every path to `/index.html` so client-side routes such as `/builder` survive a reload |
| `backend` | `backend/` | FastAPI on Python 3.12 | entrypoint `app.main:app`, dependencies from `backend/requirements.txt`, `maxDuration` 60 s, tests / `.venv` / local DB excluded from the function bundle |

Top-level rewrites send `/api/*` and `/uploads/*` to `backend` and everything else to `frontend`. The browser therefore calls the API on its own origin, so `VITE_API_URL` stays empty in production.

**Deploying your own copy:**

```bash
npm i -g vercel
vercel login
vercel link --yes --project pc-builder-3d        # creates the project and connects the GitHub repository

# Project environment variables (repeat with --environment preview for preview deployments)
printf '%s' 'sqlite:////tmp/pcbuilder.db' | vercel env add DATABASE_URL production
printf '%s' '/tmp/uploads'               | vercel env add UPLOAD_DIR production
printf '%s' 'production'                 | vercel env add APP_ENV production
printf '%s' '<long random string>'       | vercel env add JWT_SECRET production
printf '%s' 'admin@pcbuilder.local'      | vercel env add ADMIN_EMAIL production
printf '%s' '<strong password>'          | vercel env add ADMIN_PASSWORD production
printf '%s' 'https://pc-builder-3d-two.vercel.app' | vercel env add CORS_ORIGINS production

vercel --prod
```

**Serverless notes.**

- Vercel Functions have a read-only filesystem except for `/tmp`, so the deployment points `DATABASE_URL` at `sqlite:////tmp/pcbuilder.db` and `UPLOAD_DIR` at `/tmp/uploads`.
- On every cold start `backend/app/main.py` creates the upload folder and runs the idempotent seed (hardware catalogue, lessons, challenges, bootstrap administrator), so the site is always usable even on a brand-new instance.
- Anything written at runtime — registered accounts, builds, diagnostics, uploaded files — lives only in that instance's `/tmp`. It survives while the instance stays warm and is lost when the instance is recycled, so treat the live deployment as a demo: for durable data, point `DATABASE_URL` at a hosted PostgreSQL database (add `psycopg[binary]` to `backend/requirements.txt`) and move uploads to object storage.
- `pclab/` (the local Eniun PC Lab reference clone) is excluded from both Git and Vercel through `.gitignore` and `.vercelignore`.

### Other platforms

1. **Database:** provision PostgreSQL and set `DATABASE_URL` (install the driver, e.g. `pip install "psycopg[binary]"`). Tables and seed data are created on first start.
2. **Secrets:** set a long random `JWT_SECRET`, `APP_ENV=production`, a strong `ADMIN_PASSWORD`, and `CORS_ORIGINS` to the public web origin.
3. **Backend:** deploy the FastAPI app (any container or PaaS that runs Python). Persist `UPLOAD_DIR` on a volume so uploaded models and images survive restarts.
4. **Frontend:** build with `VITE_API_URL=https://api.example.com npm run build` and serve `frontend/dist` as static files (or deploy to any static host).
5. **Reverse proxy / TLS:** terminate HTTPS in front of both services. If the frontend and API share one origin, route `/api` and `/uploads` to the backend and serve everything else from `dist`; then `VITE_API_URL` can stay empty.
6. **Uploads:** `GET /uploads/...` is served by the backend from `UPLOAD_DIR`; the proxy must forward that path as well.

---

## Using the simulator

### Controls in the 3D workspace

| Action | How |
| --- | --- |
| Orbit / zoom / pan | Left-drag / scroll / right-drag |
| Pick up a component | Click it in the **Hardware inventory** on the left (parts marked "Needed now" belong to the current step) |
| Rotate the held component | Press `R` (90° steps) |
| Place the component | Move the pointer over the workspace and click on or near the highlighted mounting point |
| Cancel holding / cable mode | Press `Esc` |
| Connect a cable | Click **Connect** for the cable (right panel or Cables tab), or click a glowing port marker directly: first the source port, then the destination port |
| Remove a component | Select it and press **Remove component** in the Component tab |
| Power on | Click the case's front power button or **Power on** in the station toolbar |
| Camera presets | Toolbar buttons: Perspective, Bench, Internal, Close-up, Front, Top, Desk |
| Inspection | **Open/Close case**, **Transparent case**, **Transparent board**, **Exploded view**, **Labels**, **Mount highlights** |
| Steps | **Previous step** / **Next step** in the bottom bar, or click any step in the workshop checklist |
| Undo / Redo / Save | Top bar buttons or `Ctrl+Z`, `Ctrl+Shift+Z` / `Ctrl+Y`, `Ctrl+S` |

### Typical workflow

1. **Builder (3D workshop)** — follow the 40 guided steps: case and motherboard on the bench, CPU, RAM, M.2 SSD, paste, cooler, CPU fan → PSU, 24-pin ATX, 8-pin EPS, front panel, GPU, case fans, remaining cables, cable management, close case → monitor, display cable, keyboard, mouse, power → POST, BIOS, OS boot.
2. **Compatibility** — review live rule results, power estimate and thermal analysis.
3. **Testing Lab** — run POST, inspect each stage, read the BIOS summary and boot the simulated OS.
4. **Troubleshooting Centre** — if POST failed, review each fault, use **Locate problem in 3D**, apply the repair, then **Test again**.
5. **Reports** — generate the report and download the PDF.

### Install order and dependencies

The engine enforces physical dependencies: the case before the motherboard, the motherboard before the CPU, RAM, GPU, storage and fans, the CPU before the cooler, and the PSU before any power connection. The case must be open to install internal parts. Components that other parts depend on (or that still have cables attached) cannot be removed.

---

## Simulation engines

| Engine | File | Responsibility |
| --- | --- | --- |
| State | `services/state.py` | State normalisation, installed-part queries, port capacities, RAM and storage summaries. |
| Assembly | `services/assembly_engine.py` | Slot validation, orientation, form factor, socket, clearance, capacity and dependency rules for install/remove. |
| Cables | `services/cable_engine.py` | Required cable list, port-level connection validation, duplicate and capacity checks. |
| Power | `services/power_engine.py` | Typical/peak wattage, recommended PSU, headroom, connector check. |
| Compatibility | `services/compatibility_engine.py` | 21 rules with severity, explanation and alternatives. |
| Thermal | `services/thermal_engine.py` | Temperature estimates, cooler capacity, airflow score. |
| Diagnostics | `services/diagnostic_engine.py` | Fault codes with severity, cause, evidence, solution steps, 3D anchor and POST-blocking flag. |
| POST | `services/post_engine.py` | 10-stage self-test, BIOS summary, boot result. |
| Challenges | `services/challenge_engine.py` | Condition checks, pass/fail and score. |
| Reports | `services/report_engine.py`, `services/pdf.py` | Score with deductions, report data, dependency-free PDF 1.4 output. |

### POST stages

`POWER_INIT` → `MOTHERBOARD_INIT` → `CPU_INIT` → `MEMORY_INIT` → `GPU_INIT` → `STORAGE_DETECT` → `COOLING_CHECK` → `POST_RESULT`

### Scoring

The score starts at 100. Deductions apply for failed POST, boot problems, open faults, compatibility errors/warnings, missing cables, mistakes and connection errors. The report lists every deduction with its point value.

---

## API overview

All endpoints are prefixed with `/api`. Protected endpoints require `Authorization: Bearer <token>`.

| Group | Endpoints |
| --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/forgot-password`, `POST /auth/reset-password` |
| Hardware | `GET /hardware`, `GET /hardware/categories`, `GET /hardware/{id}`, `GET /hardware/{id}/compatible-components` |
| Builds | `POST/GET /builds`, `GET/PUT/DELETE /builds/{id}`, `POST /builds/{id}/duplicate`, `POST /builds/{id}/install`, `POST /builds/{id}/remove`, `POST /builds/{id}/position`, `POST /builds/{id}/rotate`, `POST /builds/{id}/connections`, `DELETE /builds/{id}/connections/{cid}`, `POST /builds/{id}/validate`, `POST /builds/{id}/simulate`, `POST /builds/{id}/post`, `GET /builds/{id}/status` |
| Diagnostics | `POST/GET /builds/{id}/diagnostics`, `POST /builds/{id}/diagnostics/{eventId}/retest` |
| Reports | `POST/GET /builds/{id}/report`, `GET /builds/{id}/report/pdf` |
| Compatibility | `POST /compatibility/check`, `GET /dashboard` |
| Challenges | `GET /challenges`, `GET /challenges/{id}`, `POST /challenges/{id}/start`, `POST /challenges/{id}/complete` |
| Learning | `GET /lessons`, `GET /lessons/{id}`, `POST /lessons/{id}/complete` |
| Admin (admin role) | `GET /admin/stats`, `GET /admin/users`, `PUT /admin/users/{id}/role`, `POST/PUT/DELETE /admin/hardware[/{id}]`, `POST /admin/hardware/{id}/model?kind=model\|image`, `POST /admin/lessons`, `POST /admin/challenges` |

---

## Security

- Passwords are hashed with PBKDF2-SHA256 (210,000 iterations, per-password random salt).
- Access tokens are signed with HMAC-SHA256 and carry an expiry.
- Role-based access control: admin endpoints require the `admin` role; administrators cannot remove their own admin role.
- Every build, diagnostic, report and completion is scoped to its owner.
- Rate limiting on login, registration and password-reset requests.
- Uploads are restricted by extension, size and content signature (GLB must start with the `glTF` magic; glTF must contain an asset description; images are limited to png/jpg/jpeg/webp/svg).
- Password-reset tokens are stored hashed, expire, and are never echoed when `APP_ENV=production`.
- Validation errors return clean 422 messages; unexpected errors return a generic 500 without internals.

---

## Default accounts

On first start the database is seeded with one administrator:

- **Email:** `admin@pcbuilder.local`
- **Password:** `Admin#12345`

Change these through `ADMIN_EMAIL` / `ADMIN_PASSWORD` before the first start in any shared environment. Additional accounts can be created from the sign-in page (**Create account**); administrators can promote users from **Administration → Users**.

---

## Known limitations and design notes

- **Physics:** the original specification preferred Rapier for rigid-body physics. This implementation uses React Three Fiber pointer raycasting against a placement plane combined with slot-distance checks, which is deterministic, lightweight and sufficient for guided assembly. No physics engine dependency is required.
- **3D models:** components are rendered with procedural geometry sized from their specifications. The admin dashboard can upload `.glb` / `.gltf` models and images per component (validated and stored), and the URLs are kept on the component record; the scene currently renders procedural geometry and does not yet load uploaded meshes.
- **Hardware catalogue:** 75 components, including a Mini-ITX motherboard (`mb-asus-rog-strix-b760-i`) so compact cases such as the Cooler Master NR200 can be used in complete builds. New catalogue entries are added to existing databases on start without overwriting administrator edits.
- **Rate limiter:** in-memory per process. For multi-worker or multi-instance deployments use a shared store (e.g. Redis) at the proxy or application layer.
- **Password reset delivery:** no e-mail provider is integrated. In development the reset token is returned by the API and shown on the sign-in page; in production it is withheld and must be delivered out of band.
- **PDF:** generated by a small dependency-free writer (PDF 1.4, Helvetica, text only) to avoid native dependencies.
- **SQLite:** the default database is ideal for local use and evaluation. Use PostgreSQL for production workloads.
- **Simulated OS desktop:** the booted desktop (system info, file manager, hardware monitor, device manager, settings) is an in-app simulation driven by real POST results, not a virtual machine.
- **Guided workshop layer:** the 40-step plan is derived from the authoritative backend state (`installed`, `connections`, `caseOpen`, `powerSwitch`, POST) plus the `state.guide.confirmed` list; the guide never stores its own copy of the hardware state. Because the backend treats the case as the assembly fixture, Workshop 1 step 1 installs the case on the bench and the motherboard is mounted in it from the start of the guided flow.
- **Port markers:** connector markers for the active cable are drawn on top of the case geometry and stay clickable through parts in front of them, so headers hidden behind a large air cooler remain reachable. Click-to-place intersects the pointer ray with the mounting point's depth plane rather than using a raw 3D distance, so aiming at the visible ring always counts.

---

## Development checklist

- [x] Phase 1 — Project scaffolding (backend, frontend, tooling)
- [x] Phase 2 — Hardware database and seed catalogue
- [x] Phase 3 — Authentication, roles and security
- [x] Phase 4 — Build state, install/remove validation
- [x] Phase 5 — Compatibility, power and thermal engines
- [x] Phase 6 — Cable engine and port validation
- [x] Phase 7 — Diagnostic engine and POST simulation
- [x] Phase 8 — 3D workspace (React Three Fiber scene, interactions, cables)
- [x] Phase 9 — Testing Lab, simulated BIOS and OS desktop
- [x] Phase 10 — Learning Centre and Challenges
- [x] Phase 11 — Reports, scoring and PDF export
- [x] Phase 12 — Administration dashboard
- [x] Phase 13 — Tests, documentation and hardening
