import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api';

const HomePage = ({ setUser }) => {
  const navigate = useNavigate();
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    email: '',
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      let response;
      if (isLogin) {
        response = await authAPI.login(formData.username, formData.password);
      } else {
        response = await authAPI.register(
          formData.username,
          formData.email,
          formData.password
        );
      }

      const { access_token, user } = response.data;
      localStorage.setItem('access_token', access_token);
      localStorage.setItem('user', JSON.stringify(user));
      setUser(user);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.detail || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.content}>
        <div style={styles.welcomeSection}>
          <h1 style={styles.mainTitle}>🚗 Welcome to SD-IOV Simulator</h1>
          <p style={styles.subtitle}>
            Master the rules of the road in an interactive driving simulator
          </p>
          <div style={styles.features}>
            <div style={styles.feature}>
              <span style={styles.featureIcon}>🎮</span>
              <h3>Play Driving Scenarios</h3>
              <p>Face realistic traffic situations and make correct decisions</p>
            </div>
            <div style={styles.feature}>
              <span style={styles.featureIcon}>🚙</span>
              <h3>Buy Vehicles</h3>
              <p>Unlock different vehicles as you progress in the game</p>
            </div>
            <div style={styles.feature}>
              <span style={styles.featureIcon}>📊</span>
              <h3>Track Statistics</h3>
              <p>Monitor your driving performance and violations</p>
            </div>
          </div>
        </div>

        <div style={styles.authSection}>
          <h2 style={styles.authTitle}>
            {isLogin ? 'Login' : 'Create Account'}
          </h2>

          <form onSubmit={handleSubmit} style={styles.form}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Username</label>
              <input
                type="text"
                name="username"
                value={formData.username}
                onChange={handleChange}
                placeholder="Enter your username"
                style={styles.input}
                required
              />
            </div>

            {!isLogin && (
              <div style={styles.formGroup}>
                <label style={styles.label}>Email</label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="Enter your email"
                  style={styles.input}
                  required
                />
              </div>
            )}

            <div style={styles.formGroup}>
              <label style={styles.label}>Password</label>
              <input
                type="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Enter your password"
                style={styles.input}
                required
              />
            </div>

            {error && <div style={styles.error}>{error}</div>}

            <button
              type="submit"
              disabled={loading}
              style={{
                ...styles.submitBtn,
                opacity: loading ? 0.6 : 1,
                cursor: loading ? 'not-allowed' : 'pointer',
              }}
            >
              {loading ? 'Processing...' : isLogin ? 'Login' : 'Register'}
            </button>
          </form>

          <div style={styles.toggleAuth}>
            <p>
              {isLogin ? "Don't have an account?" : 'Already have an account?'}{' '}
              <button
                style={styles.toggleBtn}
                onClick={() => {
                  setIsLogin(!isLogin);
                  setError('');
                  setFormData({ username: '', password: '', email: '' });
                }}
              >
                {isLogin ? 'Register' : 'Login'}
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

const styles = {
  container: {
    minHeight: 'calc(100vh - 200px)',
    backgroundColor: '#0a0a0a',
    padding: '40px 20px',
  },
  content: {
    maxWidth: '1200px',
    margin: '0 auto',
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '40px',
    alignItems: 'center',
  },
  welcomeSection: {
    color: '#fff',
  },
  mainTitle: {
    fontSize: '44px',
    fontWeight: 'bold',
    marginBottom: '20px',
    color: '#00d4ff',
  },
  subtitle: {
    fontSize: '18px',
    color: '#aaa',
    marginBottom: '40px',
    lineHeight: '1.6',
  },
  features: {
    display: 'grid',
    gridTemplateColumns: '1fr',
    gap: '20px',
  },
  feature: {
    backgroundColor: '#1a1a1a',
    padding: '20px',
    borderRadius: '8px',
    borderLeft: '4px solid #00d4ff',
  },
  featureIcon: {
    fontSize: '32px',
    marginRight: '10px',
  },
  authSection: {
    backgroundColor: '#1a1a1a',
    padding: '40px',
    borderRadius: '8px',
    border: '2px solid #00d4ff',
  },
  authTitle: {
    color: '#00d4ff',
    fontSize: '28px',
    marginBottom: '30px',
    textAlign: 'center',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  label: {
    color: '#fff',
    fontWeight: '500',
  },
  input: {
    padding: '12px',
    borderRadius: '4px',
    border: '1px solid #00d4ff',
    backgroundColor: '#0a0a0a',
    color: '#fff',
    fontSize: '14px',
  },
  submitBtn: {
    padding: '12px',
    backgroundColor: '#00d4ff',
    color: '#000',
    border: 'none',
    borderRadius: '4px',
    fontWeight: 'bold',
    fontSize: '16px',
    cursor: 'pointer',
    transition: 'all 0.3s ease',
  },
  toggleAuth: {
    textAlign: 'center',
    marginTop: '20px',
    color: '#fff',
  },
  toggleBtn: {
    background: 'none',
    border: 'none',
    color: '#00d4ff',
    cursor: 'pointer',
    fontWeight: 'bold',
    fontSize: '14px',
    textDecoration: 'underline',
  },
  error: {
    backgroundColor: '#aa0000',
    color: '#fff',
    padding: '12px',
    borderRadius: '4px',
    fontSize: '14px',
  },
};

export default HomePage;