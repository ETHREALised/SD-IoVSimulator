import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Navigate, Route, Routes } from 'react-router-dom';

import Header from './components/Header';
import Navigation from './components/Navigation';
import DashboardPage from './pages/DashboardPage';
import GamePage from './pages/GamePage';
import HomePage from './pages/HomePage';
import ShopPage from './pages/ShopPage';
import { authAPI } from './services/api';

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const bootstrapAuth = async () => {
      const token = localStorage.getItem('access_token');
      const storedUser = localStorage.getItem('user');

      if (!token || !storedUser) {
        localStorage.removeItem('access_token');
        localStorage.removeItem('user');
        setLoading(false);
        return;
      }

      try {
        const parsedUser = JSON.parse(storedUser);
        setUser(parsedUser);

        const response = await authAPI.getCurrentUser();
        handleUpdateUser(response.data);
      } catch (err) {
        localStorage.removeItem('access_token');
        localStorage.removeItem('user');
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    bootstrapAuth();
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('user');
    setUser(null);
  };

  const handleUpdateUser = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('user', JSON.stringify(updatedUser));
  };

  if (loading) {
    return (
      <div style={styles.loadingContainer}>
        <p style={{ color: '#fff' }}>Loading...</p>
      </div>
    );
  }

  return (
    <Router>
      <div style={styles.app}>
        {user && <Header user={user} onLogout={handleLogout} />}
        {user && <Navigation />}

        <Routes>
          <Route
            path="/"
            element={
              user ? (
                <Navigate to="/dashboard" replace />
              ) : (
                <HomePage setUser={handleUpdateUser} />
              )
            }
          />
          <Route
            path="/dashboard"
            element={
              user ? <DashboardPage user={user} onUpdateUser={handleUpdateUser} /> : <Navigate to="/" replace />
            }
          />
          <Route
            path="/shop"
            element={
              user ? (
                <ShopPage user={user} onUpdateUser={handleUpdateUser} />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route
            path="/game"
            element={
              user ? <GamePage user={user} onUpdateUser={handleUpdateUser} /> : <Navigate to="/" replace />
            }
          />
          <Route
            path="*"
            element={<Navigate to={user ? '/dashboard' : '/'} replace />}
          />
        </Routes>

        <Footer />
      </div>
    </Router>
  );
}

const Footer = () => (
  <footer style={styles.footer}>
    <div style={styles.footerContent}>
      <p>&copy; 2024 SD-IOV Smart Driving Simulator. All rights reserved.</p>
      <p>Master the rules of the road and become a responsible driver!</p>
    </div>
  </footer>
);

const styles = {
  app: {
    minHeight: '100vh',
    backgroundColor: '#0a0a0a',
    display: 'flex',
    flexDirection: 'column',
  },
  loadingContainer: {
    minHeight: '100vh',
    backgroundColor: '#0a0a0a',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    backgroundColor: '#1a1a1a',
    borderTop: '2px solid #00d4ff',
    padding: '20px',
    marginTop: 'auto',
    textAlign: 'center',
    color: '#aaa',
    fontSize: '13px',
  },
  footerContent: {
    maxWidth: '1200px',
    margin: '0 auto',
  },
};

export default App;
