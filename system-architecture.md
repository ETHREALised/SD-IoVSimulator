# System Architecture

## High-Level Architecture

```mermaid
flowchart TB
    subgraph Client[Client Layer]
      UI[React App]
      Pages[Home / Dashboard / Shop / Game]
      APIClient[Axios API Client]
      UI --> Pages --> APIClient
    end

    subgraph Backend[Application Layer - FastAPI]
      Routes[Route Handlers in app.py]
      Services[AuthService / VehicleService / ChallanService / StatsService]
      Scenario[ScenarioEngine]
      Rules[RuleEngine]
      Routes --> Services
      Routes --> Scenario
      Routes --> Rules
    end

    subgraph Data[Persistence Layer]
      ORM[SQLAlchemy Models]
      DB[(SQLite: sd_iov.db)]
      ORM --> DB
    end

    APIClient <--> Routes
    Services <--> ORM
```

## Backend Components

- `app.py`
  - FastAPI app creation
  - CORS middleware setup
  - Route declarations
  - JWT-protected dependency (`get_current_user`)
  - In-memory `game_sessions` lifecycle
- `services.py`
  - Domain/business logic split by feature
  - Registration/login and password verification
  - Vehicle purchase/selection
  - Challan creation/payment
  - Stats updates and dashboard aggregation
- `scenario_engine.py`
  - Scenario catalog and random scenario generation
- `rule_engine.py`
  - Action validation and correct/incorrect evaluation logic
- `database.py` + `models.py`
  - SQLAlchemy engine/session setup
  - Table definitions and relationships

## Frontend Components

- `App.js`
  - Auth bootstrap from local storage
  - Route protection and navigation flow
- `services/api.js`
  - Centralized API methods
  - Request interceptor for Bearer token
  - 401 fallback to sign-out flow
- `pages/HomePage.js`
  - Login/register flow
- `pages/ShopPage.js`
  - Vehicle browsing, buying, selecting
- `pages/DashboardPage.js`
  - Aggregate stats, pending challans, payment actions
- `pages/GamePage.js`
  - Canvas driving simulation
  - Event resolution and backend sync (`/simulation-event`)
  - Session open/close (`/start-game`, `/end-game`)

## Runtime Behavior

- Frontend maintains UI state and simulation state.
- Backend owns authoritative financial and violation state.
- SQLite is source of truth for persistent entities.
- Active game sessions are runtime-only and reset on backend restart.
