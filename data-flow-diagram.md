# Data Flow Diagram

This document shows how data moves through the SD-IOV simulator from UI events to persistence.

## Level 0 Data Flow

```mermaid
flowchart LR
    U[User] --> F[React Frontend]
    F -->|HTTP JSON| A[FastAPI API]
    A --> S[Service Layer]
    S --> E[Scenario and Rule Engines]
    S --> D[(SQLite DB)]
    E --> A
    A -->|JSON responses| F
    F --> U
```

## Level 1 Game Session Flow

```mermaid
flowchart TD
    A[Player starts drive in GamePage] --> B[POST /start-game]
    B --> C{Backend pre-checks}
    C -->|Vehicle exists and start allowed| D[Create in-memory game session]
    C -->|Blocked| E[Return reason to frontend]
    D --> F[Frontend runs canvas simulation loop]
    F --> G[Player clears or violates event]
    G --> H[POST /simulation-event/{session_id}]
    H --> I{success?}
    I -->|Yes| J[Credit coins to user balance]
    I -->|No with challan| K[Create challan record]
    J --> L[Update session stats]
    K --> L
    L --> M[Return updated balance and challan status]
    M --> N[Frontend updates HUD, log, and wallet]
    N --> O[POST /end-game/{session_id}]
    O --> P[Persist aggregate stats and close session]
```

## Data Stores and Main Records

- `users`: auth identity, wallet balance, aggregate counters
- `vehicles`: purchased vehicles and selected vehicle state
- `challans`: violation entries, amount, paid/unpaid state
- `stats`: gameplay aggregates (correct/wrong actions, totals)
- in-memory `game_sessions` (backend): active session runtime state

## Key Payload Types

- Auth payloads: `UserRegister`, `UserLogin`, `TokenResponse`
- Gameplay payloads: `SimulationEventSubmission`, `SimulationEventResult`, `GameEndResponse`
- Management payloads: `VehicleResponse`, `ChallanResponse`, `DashboardResponse`
