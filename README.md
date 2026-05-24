# SD-IOV Smart Driving Simulator

A full-stack smart-driving simulator where users buy vehicles, run simulation sessions, clear events, and manage challans (traffic fines) through a dashboard workflow.

## Documentation Map

- [System Architecture](./system-architecture.md)
- [Data Flow Diagram](./data-flow-diagram.md)
- [Implementation Details](./implementation.md)

## Features

- User authentication with JWT (`/register`, `/login`, `/me`)
- Vehicle purchase and selection system
- Real-time canvas driving simulation (frontend)
- Rule/event evaluation with challan generation
- Recovery flow: continue driving to earn coins and clear pending challans
- Dashboard with stats, pending challans, and wallet balance

## Tools and Technologies

| Layer | Tool/Tech | How it is used in this project |
| --- | --- | --- |
| Frontend | React 18 | SPA UI with page routing and stateful gameplay screens |
| Frontend Routing | `react-router-dom` | Routes: Home, Dashboard, Game, Shop |
| HTTP Client | Axios | API client with JWT request interceptor and 401 redirect handling |
| Frontend Runtime | Create React App (`react-scripts`) | Local dev/build scripts |
| Game Rendering | HTML5 Canvas API | Real-time simulation visuals and animations in `GamePage.js` |
| Backend API | FastAPI | REST endpoints for auth, game sessions, vehicles, challans, dashboard |
| ASGI Server | Uvicorn | Runs the FastAPI application locally |
| Validation/DTO | Pydantic v2 | Request/response schemas in `schemas.py` |
| ORM | SQLAlchemy v2 | Models, persistence, and query layer |
| Database | SQLite | Local relational storage (`backend/sd_iov.db`) |
| Security | JWT (`pyjwt`) | Access tokens for authenticated routes |
| Password Hashing | Passlib + bcrypt | Secure password hashing and verification |
| Config | `python-dotenv` + env vars | Loads runtime config from `.env` |

## Project Structure

```text
sd_iov_simulator/
  backend/
    app.py
    config.py
    database.py
    models.py
    schemas.py
    services.py
    scenario_engine.py
    rule_engine.py
    utils.py
    requirements.txt
    sd_iov.db
  frontend/
    package.json
    public/index.html
    src/
      App.js
      index.js
      index.css
      components/
      pages/
      services/api.js
  README.md
  data-flow-diagram.md
  system-architecture.md
  implementation.md
```

## Setup and Run

### Prerequisites

- Python 3.10+
- Node.js 18+ and npm

### 1. Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn app:app --reload --host 127.0.0.1 --port 8000
```

Backend URL: `http://127.0.0.1:8000`  
API docs: `http://127.0.0.1:8000/docs`

### 2. Frontend

```bash
cd frontend
npm install
npm start
```

Frontend URL: `http://localhost:3000`

## Environment Variables

Backend (`backend/.env`, optional):

```env
DATABASE_URL=sqlite:///./sd_iov.db
SECRET_KEY=your-secret-key-change-in-production
DEBUG=True
HOST=127.0.0.1
PORT=8000
```

Frontend (`frontend/.env`, optional):

```env
REACT_APP_API_URL=http://localhost:8000
```

## API Summary

### Auth

- `POST /register`
- `POST /login`
- `GET /me`

### Game

- `POST /start-game`
- `GET /get-scenario/{session_id}`
- `POST /submit-action/{session_id}`
- `POST /simulation-event/{session_id}`
- `POST /end-game/{session_id}`

### Vehicles

- `GET /vehicles`
- `GET /available-vehicles`
- `POST /buy-vehicle/{vehicle_type}`
- `POST /select-vehicle/{vehicle_id}`

### Challans

- `GET /challans`
- `GET /challans/pending`
- `POST /pay-challan/{challan_id}`

### Dashboard

- `GET /dashboard`

## Notes

- `game_sessions` are in-memory in `backend/app.py`; restarting backend clears active sessions.
- SQLite persists user, vehicle, challan, and stats data across runs.
