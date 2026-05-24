import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000';

// Create axios instance with default config
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests if available
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle response errors
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('access_token');
      localStorage.removeItem('user');
      window.location.href = '/';
    }
    return Promise.reject(error);
  }
);

// ===== Authentication APIs =====
export const authAPI = {
  register: (username, email, password) =>
    apiClient.post('/register', { username, email, password }),

  login: (username, password) =>
    apiClient.post('/login', { username, password }),

  getCurrentUser: () =>
    apiClient.get('/me'),
};

// ===== Game APIs =====
export const gameAPI = {
  startGame: () =>
    apiClient.post('/start-game'),

  getScenario: (sessionId) =>
    apiClient.get(`/get-scenario/${sessionId}`),

  submitAction: (sessionId, scenarioId, action, vehicleId) =>
    apiClient.post(`/submit-action/${sessionId}`, {
      scenario_id: scenarioId,
      action: action,
      vehicle_id: vehicleId,
    }),

  submitSimulationEvent: (sessionId, payload) =>
    apiClient.post(`/simulation-event/${sessionId}`, payload),

  endGame: (sessionId) =>
    apiClient.post(`/end-game/${sessionId}`),
};

// ===== Vehicle APIs =====
export const vehicleAPI = {
  getVehicles: () =>
    apiClient.get('/vehicles'),

  getAvailableVehicles: () =>
    apiClient.get('/available-vehicles'),

  buyVehicle: (vehicleType) =>
    apiClient.post(`/buy-vehicle/${vehicleType}`),

  selectVehicle: (vehicleId) =>
    apiClient.post(`/select-vehicle/${vehicleId}`),
};

// ===== Challan APIs =====
export const challanAPI = {
  getChallans: () =>
    apiClient.get('/challans'),

  getPendingChallans: () =>
    apiClient.get('/challans/pending'),

  payChallan: (challanId) =>
    apiClient.post(`/pay-challan/${challanId}`),
};

// ===== Dashboard APIs =====
export const dashboardAPI = {
  getDashboard: () =>
    apiClient.get('/dashboard'),
};

export default apiClient;
