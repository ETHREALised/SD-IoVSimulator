import React from 'react';
import { useNavigate } from 'react-router-dom';

const Header = ({ user, onLogout }) => {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('user');
    onLogout();
    navigate('/');
  };

  return (
    <header style={styles.header}>
      <div style={styles.container}>
        <div style={styles.title}>
          <h1 style={styles.h1}>🚗 SD-IOV Smart Driving Simulator</h1>
        </div>
        {user && (
          <div style={styles.userInfo}>
            <span style={styles.username}>Welcome, {user.username}!</span>
            <span style={styles.balance}>💰 ₹{user.balance.toFixed(2)}</span>
            <button style={styles.logoutBtn} onClick={handleLogout}>
              Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
};

const styles = {
  header: {
    backgroundColor: '#1a1a1a',
    color: '#fff',
    padding: '20px 0',
    borderBottom: '3px solid #00d4ff',
    marginBottom: '20px',
  },
  container: {
    maxWidth: '1200px',
    margin: '0 auto',
    padding: '0 20px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    flex: 1,
  },
  h1: {
    margin: 0,
    fontSize: '28px',
    fontWeight: 'bold',
  },
  userInfo: {
    display: 'flex',
    alignItems: 'center',
    gap: '20px',
  },
  username: {
    fontSize: '16px',
    fontWeight: '500',
  },
  balance: {
    fontSize: '16px',
    fontWeight: 'bold',
    color: '#00ff00',
  },
  logoutBtn: {
    padding: '8px 16px',
    backgroundColor: '#ff0000',
    color: '#fff',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: 'bold',
    transition: 'all 0.3s ease',
  },
};

export default Header;