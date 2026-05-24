import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { vehicleAPI } from '../services/api';

const ShopPage = ({ user, onUpdateUser }) => {
  const navigate = useNavigate();
  const [vehicles, setVehicles] = useState([]);
  const [userVehicles, setUserVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!user) {
      navigate('/');
      return;
    }
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [availableRes, userVehiclesRes] = await Promise.all([
        vehicleAPI.getAvailableVehicles(),
        vehicleAPI.getVehicles(),
      ]);

      setVehicles(availableRes.data);
      setUserVehicles(userVehiclesRes.data);
    } catch (err) {
      setError('Failed to load shop data');
    } finally {
      setLoading(false);
    }
  };

  const handleBuyVehicle = async (vehicleType) => {
    try {
      setError('');
      setMessage('');

      const response = await vehicleAPI.buyVehicle(vehicleType);

      setMessage(`✅ Successfully purchased ${response.data.vehicle_name}!`);
      setUserVehicles([...userVehicles, response.data]);

      // Update user balance in parent
      if (onUpdateUser) {
        // Refresh user data
        navigate('/dashboard');
      }

      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to buy vehicle');
    }
  };

  const handleSelectVehicle = async (vehicleId) => {
    try {
      setError('');
      const response = await vehicleAPI.selectVehicle(vehicleId);

      // Update local state
      setUserVehicles(
        userVehicles.map((v) => ({
          ...v,
          is_selected: v.id === vehicleId,
        }))
      );

      setMessage('✅ Vehicle selected for gameplay!');
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      setError('Failed to select vehicle');
    }
  };

  if (loading) {
    return (
      <div style={styles.container}>
        <p style={{ color: '#fff' }}>Loading shop...</p>
      </div>
    );
  }

  const ownedVehicleIds = new Set(userVehicles.map((v) => v.id));

  return (
    <div style={styles.container}>
      <div style={styles.maxWidth}>
        <h1 style={styles.title}>🏬 Vehicle Shop</h1>
        <p style={styles.subtitle}>Your Balance: ₹{user.balance.toFixed(2)}</p>

        {error && <div style={styles.errorBox}>{error}</div>}
        {message && <div style={styles.successBox}>{message}</div>}

        <div style={styles.tabsContainer}>
          {/* Available Vehicles */}
          <div style={styles.section}>
            <h2 style={styles.sectionTitle}>Available Vehicles</h2>
            <div style={styles.vehiclesGrid}>
              {vehicles.map((vehicle) => {
                const isOwned = userVehicles.some(
                  (v) => v.vehicle_type === vehicle.vehicle_type
                );

                return (
                  <div key={vehicle.id} style={styles.vehicleCard}>
                    <div style={styles.vehicleIcon}>
                      {vehicle.vehicle_type === 'basic_sedan' && '🚗'}
                      {vehicle.vehicle_type === 'sports_car' && '🏎️'}
                      {vehicle.vehicle_type === 'suv' && '🚙'}
                      {vehicle.vehicle_type === 'electric_car' && '⚡'}
                    </div>
                    <h3 style={styles.vehicleName}>{vehicle.vehicle_name}</h3>
                    <p style={styles.vehicleDesc}>{vehicle.description}</p>
                    <p style={styles.vehiclePrice}>₹{vehicle.price.toFixed(2)}</p>

                    {isOwned ? (
                      <div>
                        <p style={styles.ownedLabel}>✓ Owned</p>
                        <button
                          onClick={() =>
                            handleSelectVehicle(
                              userVehicles.find(
                                (v) => v.vehicle_type === vehicle.vehicle_type
                              ).id
                            )
                          }
                          style={styles.selectBtn}
                        >
                          {userVehicles.find(
                            (v) => v.vehicle_type === vehicle.vehicle_type
                          ).is_selected
                            ? '✓ Selected'
                            : 'Select'}
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => handleBuyVehicle(vehicle.vehicle_type)}
                        disabled={user.balance < vehicle.price}
                        style={{
                          ...styles.buyBtn,
                          opacity: user.balance < vehicle.price ? 0.5 : 1,
                          cursor:
                            user.balance < vehicle.price
                              ? 'not-allowed'
                              : 'pointer',
                        }}
                      >
                        {user.balance < vehicle.price
                          ? 'Insufficient Balance'
                          : 'Buy'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Owned Vehicles */}
          {userVehicles.length > 0 && (
            <div style={styles.section}>
              <h2 style={styles.sectionTitle}>Your Vehicles ({userVehicles.length})</h2>
              <div style={styles.vehiclesGrid}>
                {userVehicles.map((vehicle) => (
                  <div key={vehicle.id} style={styles.vehicleCard}>
                    <div style={styles.ownedBadge}>✓ OWNED</div>
                    <div style={styles.vehicleIcon}>
                      {vehicle.vehicle_type === 'basic_sedan' && '🚗'}
                      {vehicle.vehicle_type === 'sports_car' && '🏎️'}
                      {vehicle.vehicle_type === 'suv' && '🚙'}
                      {vehicle.vehicle_type === 'electric_car' && '⚡'}
                    </div>
                    <h3 style={styles.vehicleName}>{vehicle.vehicle_name}</h3>
                    <p style={styles.vehicleType}>{vehicle.vehicle_type}</p>
                    <p style={styles.purchaseDate}>
                      Purchased: {new Date(vehicle.purchased_at).toLocaleDateString()}
                    </p>

                    <button
                      onClick={() => handleSelectVehicle(vehicle.id)}
                      style={{
                        ...styles.selectBtn,
                        backgroundColor: vehicle.is_selected ? '#00ff00' : '#0077aa',
                        color: vehicle.is_selected ? '#000' : '#fff',
                      }}
                    >
                      {vehicle.is_selected ? '✓ Selected' : 'Select for Game'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const styles = {
  container: {
    minHeight: 'calc(100vh - 200px)',
    backgroundColor: '#0a0a0a',
    padding: '30px 20px',
  },
  maxWidth: {
    maxWidth: '1200px',
    margin: '0 auto',
  },
  title: {
    color: '#00d4ff',
    fontSize: '36px',
    margin: '0 0 10px 0',
    textAlign: 'center',
  },
  subtitle: {
    color: '#aaa',
    fontSize: '16px',
    textAlign: 'center',
    marginBottom: '30px',
  },
  errorBox: {
    backgroundColor: '#aa0000',
    color: '#fff',
    padding: '15px',
    borderRadius: '4px',
    marginBottom: '20px',
    textAlign: 'center',
  },
  successBox: {
    backgroundColor: '#00aa00',
    color: '#fff',
    padding: '15px',
    borderRadius: '4px',
    marginBottom: '20px',
    textAlign: 'center',
  },
  tabsContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '40px',
  },
  section: {
    backgroundColor: '#1a1a1a',
    padding: '30px',
    borderRadius: '8px',
    border: '2px solid #00d4ff',
  },
  sectionTitle: {
    color: '#00d4ff',
    fontSize: '24px',
    margin: '0 0 20px 0',
  },
  vehiclesGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
    gap: '20px',
  },
  vehicleCard: {
    backgroundColor: '#0a0a0a',
    border: '2px solid #00d4ff',
    borderRadius: '8px',
    padding: '20px',
    textAlign: 'center',
    position: 'relative',
    transition: 'all 0.3s ease',
  },
  ownedBadge: {
    position: 'absolute',
    top: '10px',
    right: '10px',
    backgroundColor: '#00ff00',
    color: '#000',
    padding: '5px 10px',
    borderRadius: '4px',
    fontWeight: 'bold',
    fontSize: '11px',
  },
  vehicleIcon: {
    fontSize: '48px',
    marginBottom: '15px',
  },
  vehicleName: {
    color: '#00d4ff',
    fontSize: '18px',
    margin: '0 0 10px 0',
  },
  vehicleDesc: {
    color: '#aaa',
    fontSize: '13px',
    margin: '0 0 15px 0',
    minHeight: '30px',
  },
  vehicleType: {
    color: '#888',
    fontSize: '12px',
    margin: '5px 0',
    textTransform: 'uppercase',
  },
  purchaseDate: {
    color: '#666',
    fontSize: '11px',
    margin: '10px 0',
  },
  vehiclePrice: {
    color: '#00ff00',
    fontSize: '20px',
    fontWeight: 'bold',
    margin: '15px 0',
  },
  ownedLabel: {
    color: '#00ff00',
    fontWeight: 'bold',
    margin: '10px 0',
  },
  buyBtn: {
    width: '100%',
    padding: '10px',
    backgroundColor: '#00d4ff',
    color: '#000',
    border: 'none',
    borderRadius: '4px',
    fontWeight: 'bold',
    cursor: 'pointer',
    transition: 'all 0.3s ease',
    marginTop: '10px',
  },
  selectBtn: {
    width: '100%',
    padding: '10px',
    backgroundColor: '#0077aa',
    color: '#fff',
    border: 'none',
    borderRadius: '4px',
    fontWeight: 'bold',
    cursor: 'pointer',
    transition: 'all 0.3s ease',
    marginTop: '10px',
  },
};

export default ShopPage;