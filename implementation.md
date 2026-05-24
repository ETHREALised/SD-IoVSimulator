# Implementation Details

## 1. Backend Implementation

### 1.1 Application Bootstrap

- Entry point: `backend/app.py`
- Calls `init_db()` on startup to create tables.
- Configures CORS (`allow_origins=["*"]`) for local frontend access.
- Uses `HTTPBearer` and JWT decoding for protected routes.

### 1.2 Data Model

- `User`
  - Identity: `username`, `email`, `hashed_password`
  - Economy: `balance`
  - Counters: `total_games`, `total_violations`
- `Vehicle`
  - Ownership via `user_id`
  - Selection state via `is_selected`
- `Challan`
  - Violation type, amount, description
  - Payment state (`is_paid`, `paid_at`)
- `Stats`
  - Aggregated gameplay stats per user (`user_id` unique)

### 1.3 Service Layer

- `AuthService`
  - Validates uniqueness for username/email
  - Hashes passwords with Passlib+bcrypt
  - Issues JWT on login/register
- `VehicleService`
  - Returns catalog from configured price list
  - Handles wallet deduction and vehicle insert on buy
  - Ensures one selected vehicle at a time
- `ChallanService`
  - Creates challans for violations
  - Computes pending challan amount
  - Processes payment and wallet deduction
- `StatsService`
  - Updates game totals when session ends
  - Credits wallet rewards for successful event clears
  - Builds dashboard payload and start-game readiness flags

### 1.4 Simulation and Rules

- `ScenarioEngine`
  - Maintains scenario catalog and active scenario
  - Produces random scenario objects (`scenario_id`, `correct_action`, `fine_amount`)
- `RuleEngine`
  - Verifies action is valid
  - Evaluates action against current scenario
  - Returns correctness, points, and challan metadata

### 1.5 Session Management

- `game_sessions` (dict in `app.py`) stores active session runtime stats:
  - `scenarios_completed`, `correct_actions`, `wrong_actions`, `total_fines`, `points_earned`, `coins_earned`
- Session is created by `/start-game` and removed by `/end-game/{session_id}`.

## 2. Frontend Implementation

### 2.1 Application Shell

- `frontend/src/App.js`
  - Bootstraps auth from local storage and validates via `/me`
  - Maintains `user` state and route guards
  - Shows `Header` and `Navigation` only for authenticated users

### 2.2 API Integration

- `frontend/src/services/api.js`
  - Central Axios client with `baseURL`
  - Injects `Authorization: Bearer <token>` for requests
  - On `401`, clears auth and redirects to root
  - Exposes grouped API modules: `authAPI`, `gameAPI`, `vehicleAPI`, `challanAPI`, `dashboardAPI`

### 2.3 Feature Pages

- `HomePage.js`
  - Handles login/register forms and token storage
- `DashboardPage.js`
  - Fetches `GET /dashboard`
  - Starts game only when backend indicates readiness
  - Supports challan payment (`POST /pay-challan/{id}`)
- `ShopPage.js`
  - Loads available vehicles and owned vehicles
  - Triggers buy/select actions
- `GamePage.js`
  - Runs canvas simulation loop and keyboard controls
  - Emits backend events using `POST /simulation-event/{session_id}`
  - Opens session with `POST /start-game` and closes with `POST /end-game/{session_id}`

## 3. Main Workflow Implementations

### 3.1 Auth Workflow

1. User submits login/register form.
2. Frontend calls `/login` or `/register`.
3. Backend validates, returns token and user snapshot.
4. Frontend stores token/user and redirects to dashboard.

### 3.2 Buy and Select Vehicle

1. Frontend loads `/available-vehicles` and `/vehicles`.
2. On buy, backend checks wallet balance and inserts vehicle.
3. On select, backend clears prior selection and marks requested vehicle.

### 3.3 Driving Session and Event Sync

1. Game page starts session via `/start-game`.
2. Frontend simulation resolves event outcomes in real time.
3. Each outcome is posted to `/simulation-event/{session_id}`.
4. Backend rewards coins for success or creates challan for violations.
5. Frontend updates HUD/log/wallet from response.

### 3.4 Session Finalization

1. Frontend calls `/end-game/{session_id}`.
2. Backend persists aggregate stats.
3. Backend returns post-session balance and summary.
4. Frontend updates user state.

### 3.5 Challan Clearance

1. Dashboard fetches pending challans.
2. User pays challan via `/pay-challan/{challan_id}`.
3. Backend checks funds, deducts balance, marks challan paid.
4. Dashboard refreshes and reflects updated due amount.

## 4. Configuration and Defaults

- Database: `sqlite:///./sd_iov.db`
- JWT expiry: 30 minutes
- Initial wallet: `25000`
- Vehicle prices and fine amounts: in `backend/config.py`
- Frontend API base URL: `REACT_APP_API_URL` or fallback `http://localhost:8000`

## 5. Known Design Tradeoffs

- `game_sessions` are in-memory and not durable across backend restarts.
- SQLite is ideal for local/dev use; production would usually move to a server DB.
- CORS is wide-open for development convenience.
