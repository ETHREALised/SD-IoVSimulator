import React from 'react';
import { Link } from 'react-router-dom';

const Navigation = () => {
  return (
    <nav style={styles.nav}>
      <div style={styles.navContainer}>
        <Link to="/" style={styles.navLink}>Home</Link>
        <Link to="/dashboard" style={styles.navLink}>Dashboard</Link>
        <Link to="/game" style={styles.navLink}>Game</Link>
        <Link to="/shop" style={styles.navLink}>Shop</Link>
      </div>
    </nav>
  );
};

const styles = {
  nav: {
    backgroundColor: '#222',
    borderBottom: '2px solid #00d4ff',
    marginBottom: '20px',
    padding: '10px 0',
  },
  navContainer: {
    maxWidth: '1200px',
    margin: '0 auto',
    padding: '0 20px',
    display: 'flex',
    gap: '30px',
  },
  navLink: {
    color: '#00d4ff',
    textDecoration: 'none',
    fontSize: '16px',
    fontWeight: '500',
    padding: '8px 12px',
    borderRadius: '4px',
    transition: 'all 0.3s ease',
    display: 'inline-block',
  },
};

export default Navigation;
