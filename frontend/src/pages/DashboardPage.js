import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { dashboardAPI, challanAPI } from '../services/api';

const DashboardPage = ({ user, onUpdateUser }) => {
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedTab, setSelectedTab] = useState('stats');

  useEffect(() => {
    if (!user) {
      navigate('/');
      return;
    }
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    try {
      const response = await dashboardAPI.getDashboard();
      setDashboard(response.data);
      if (onUpdateUser) {
        onUpdateUser(response.data.user);
      }
    } catch (err) {
      console.error('Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  const handleStartGame = () => {
    if (dashboard?.start_block_reason) {
      alert(dashboard.start_block_reason);
      setSelectedTab('challans');
      return;
    }

    if (dashboard?.next_game_ready) {
      navigate('/game');
    } else {
      alert('Please buy a vehicle first');
      navigate('/shop');
    }
  };

  const handlePayChallan = async (challanId) => {
    if (window.confirm('Pay this challan?')) {
      try {
        await challanAPI.payChallan(challanId);
        await loadDashboard();
      } catch (err) {
        alert(err.response?.data?.detail || 'Failed to pay challan');
      }
    }
  };

  if (loading) {
    return (
      <div style={styles.container}>
        <p style={{ color: '#fff' }}>Loading dashboard...</p>
      </div>
    );
  }

  if (!dashboard) {
    return (
      <div style={styles.container}>
        <p style={{ color: '#fff' }}>Failed to load dashboard</p>
      </div>
    );
  }

  const { stats, active_vehicles, pending_challans } = dashboard;

  return (
    <div style={styles.container}>
      <div style={styles.maxWidth}>
        {/* Welcome Section */}
        <div style={styles.welcomeBox}>
          <div>
            <h1 style={styles.title}>Your Dashboard</h1>
            <p style={styles.subtitle}>
              Welcome back, {user.username}! Track your progress and manage your violations.
            </p>
            {dashboard.start_block_reason && (
              <p style={styles.blockedHint}>{dashboard.start_block_reason}</p>
            )}
            {!dashboard.start_block_reason && dashboard.pending_challans.length > 0 && (
              <p style={styles.recoveryHint}>
                Pending challans detected. Keep driving to earn coins, then clear the dues.
              </p>
            )}
          </div>
          <button
            onClick={handleStartGame}
            style={{
              ...styles.startGameBtn,
              opacity: dashboard.next_game_ready ? 1 : 0.6,
            }}
          >
            {dashboard.start_block_reason
              ? 'Pay Challans to Drive'
              : dashboard.pending_challans.length
                ? 'Start Game (Earn Coins)'
                : 'Start Game'}
          </button>
        </div>

        {/* Stats Grid */}
        <div style={styles.statsGrid}>
          <div style={styles.statCard}>
            <h3 style={styles.statLabel}>Total Games</h3>
            <p style={styles.statValue}>{stats.total_games_played}</p>
          </div>
          <div style={styles.statCard}>
            <h3 style={styles.statLabel}>Correct Actions</h3>
            <p style={{ ...styles.statValue, color: '#00ff00' }}>
              {stats.correct_actions}
            </p>
          </div>
          <div style={styles.statCard}>
            <h3 style={styles.statLabel}>Violations</h3>
            <p style={{ ...styles.statValue, color: '#ff0000' }}>
              {stats.total_violations}
            </p>
          </div>
          <div style={styles.statCard}>
            <h3 style={styles.statLabel}>Total Fines Paid</h3>
            <p style={styles.statValue}>₹{(stats.total_fines_paid || 0).toFixed(2)}</p>
          </div>
          <div style={styles.statCard}>
            <h3 style={styles.statLabel}>Vehicles Owned</h3>
            <p style={styles.statValue}>{stats.vehicles_owned}</p>
          </div>
          <div style={styles.statCard}>
            <h3 style={styles.statLabel}>Current Balance</h3>
            <p style={{ ...styles.statValue, color: '#00ff00' }}>
              ₹{(dashboard.balance || 0).toFixed(2)}
            </p>
          </div>
          <div style={styles.statCard}>
            <h3 style={styles.statLabel}>Pending Challans</h3>
            <p style={{ ...styles.statValue, color: dashboard.pending_challan_amount > 0 ? '#ff884d' : '#00ff00' }}>
              {(dashboard.pending_challan_amount || 0).toFixed(2)}
            </p>
          </div>
        </div>

        {/* Tabs */}
        <div style={styles.tabsSection}>
          <div style={styles.tabButtons}>
            <button
              onClick={() => setSelectedTab('stats')}
              style={{
                ...styles.tabBtn,
                backgroundColor: selectedTab === 'stats' ? '#00d4ff' : '#1a1a1a',
                color: selectedTab === 'stats' ? '#000' : '#00d4ff',
              }}
            >
              Statistics
            </button>
            <button
              onClick={() => setSelectedTab('vehicles')}
              style={{
                ...styles.tabBtn,
                backgroundColor:
                  selectedTab === 'vehicles' ? '#00d4ff' : '#1a1a1a',
                color: selectedTab === 'vehicles' ? '#000' : '#00d4ff',
              }}
            >
              Vehicles ({active_vehicles.length})
            </button>
            <button
              onClick={() => setSelectedTab('challans')}
              style={{
                ...styles.tabBtn,
                backgroundColor:
                  selectedTab === 'challans' ? '#00d4ff' : '#1a1a1a',
                color: selectedTab === 'challans' ? '#000' : '#00d4ff',
              }}
            >
              Challans ({pending_challans.length})
            </button>
          </div>

          {/* Statistics Tab */}
          {selectedTab === 'stats' && (
            <div style={styles.tabContent}>
              <h3 style={styles.tabTitle}>Detailed Statistics</h3>
              <div style={styles.statsTable}>
                <div style={styles.tableRow}>
                  <span>Games Played</span>
                  <span>{stats.total_games_played}</span>
                </div>
                <div style={styles.tableRow}>
                  <span>Correct Decisions</span>
                  <span style={{ color: '#00ff00' }}>
                    {stats.correct_actions}
                  </span>
                </div>
                <div style={styles.tableRow}>
                  <span>Wrong Decisions</span>
                  <span style={{ color: '#ff0000' }}>
                    {stats.wrong_actions}
                  </span>
                </div>
                <div style={styles.tableRow}>
                  <span>Success Rate</span>
                  <span>
                    {(() => {
                      const total = stats.correct_actions + stats.wrong_actions;
                      return total > 0 ? ((stats.correct_actions / total) * 100).toFixed(1) : 0;
                    })()}
                    %
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Vehicles Tab */}
          {selectedTab === 'vehicles' && (
            <div style={styles.tabContent}>
              <h3 style={styles.tabTitle}>Your Vehicles</h3>
              {active_vehicles.length === 0 ? (
                <p style={{ color: '#aaa' }}>
                  No vehicles yet.{' '}
                  <button
                    style={styles.linkBtn}
                    onClick={() => navigate('/shop')}
                  >
                    Buy a vehicle
                  </button>
                </p>
              ) : (
                <div style={styles.vehiclesList}>
                  {active_vehicles.map((vehicle) => (
                    <div key={vehicle.id} style={styles.vehicleCard}>
                      <div>
                        <h4 style={styles.vehicleName}>
                          🚗 {vehicle.vehicle_name}
                        </h4>
                        <p style={styles.vehicleInfo}>
                          Type: {vehicle.vehicle_type}
                        </p>
                        <p style={styles.vehicleInfo}>
                          Purchased: {new Date(vehicle.purchased_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div>
                        {vehicle.is_selected ? (
                          <span style={styles.selectedBadge}>✓ Selected</span>
                        ) : (
                          <span style={styles.notSelectedBadge}>Not Selected</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Challans Tab */}
          {selectedTab === 'challans' && (
            <div style={styles.tabContent}>
              <h3 style={styles.tabTitle}>Your Challans</h3>
              {pending_challans.length === 0 ? (
                <p style={{ color: '#00ff00' }}>Great! No pending challans.</p>
              ) : (
                <div style={styles.challansList}>
                  {pending_challans.map((challan) => (
                    <div key={challan.id} style={styles.challanCard}>
                      <div>
                        <h4 style={styles.challanType}>
                          {challan.violation_type}
                        </h4>
                        <p style={styles.challanDesc}>
                          {challan.scenario_description}
                        </p>
                        <p style={styles.challanDate}>
                          Date: {new Date(challan.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div style={styles.challanRight}>
                        <p style={styles.challanAmount}>
                          ₹{(challan.amount || 0).toFixed(2)}
                        </p>
                        <button
                          onClick={() => handlePayChallan(challan.id)}
                          style={styles.payBtn}
                        >
                          Pay
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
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
    padding: '20px',
  },
  maxWidth: {
    maxWidth: '1200px',
    margin: '0 auto',
  },
  welcomeBox: {
    backgroundColor: '#1a1a1a',
    padding: '30px',
    borderRadius: '8px',
    border: '2px solid #00d4ff',
    marginBottom: '30px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    color: '#00d4ff',
    margin: 0,
    fontSize: '32px',
    marginBottom: '10px',
  },
  subtitle: {
    color: '#aaa',
    margin: 0,
  },
  blockedHint: {
    color: '#ff9f6e',
    margin: '12px 0 0 0',
    maxWidth: '560px',
    lineHeight: 1.5,
    fontSize: '13px',
  },
  recoveryHint: {
    color: '#6dffa5',
    margin: '12px 0 0 0',
    maxWidth: '560px',
    lineHeight: 1.5,
    fontSize: '13px',
  },
  startGameBtn: {
    padding: '12px 24px',
    backgroundColor: '#00ff00',
    color: '#000',
    border: 'none',
    borderRadius: '4px',
    fontWeight: 'bold',
    fontSize: '16px',
    cursor: 'pointer',
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: '15px',
    marginBottom: '30px',
  },
  statCard: {
    backgroundColor: '#1a1a1a',
    padding: '20px',
    borderRadius: '8px',
    border: '1px solid #00d4ff',
    textAlign: 'center',
  },
  statLabel: {
    color: '#aaa',
    fontSize: '12px',
    textTransform: 'uppercase',
    margin: '0 0 10px 0',
  },
  statValue: {
    color: '#00d4ff',
    fontSize: '28px',
    fontWeight: 'bold',
    margin: 0,
  },
  tabsSection: {
    backgroundColor: '#1a1a1a',
    borderRadius: '8px',
    border: '2px solid #00d4ff',
    overflow: 'hidden',
  },
  tabButtons: {
    display: 'flex',
    borderBottom: '2px solid #00d4ff',
  },
  tabBtn: {
    flex: 1,
    padding: '15px',
    backgroundColor: '#1a1a1a',
    color: '#00d4ff',
    border: 'none',
    cursor: 'pointer',
    fontWeight: 'bold',
    transition: 'all 0.3s ease',
  },
  tabContent: {
    padding: '30px',
  },
  tabTitle: {
    color: '#00d4ff',
    margin: '0 0 20px 0',
    fontSize: '20px',
  },
  statsTable: {
    backgroundColor: '#0a0a0a',
    borderRadius: '4px',
    overflow: 'hidden',
  },
  tableRow: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '15px',
    borderBottom: '1px solid #333',
    color: '#fff',
  },
  vehiclesList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '15px',
  },
  vehicleCard: {
    backgroundColor: '#0a0a0a',
    padding: '20px',
    borderRadius: '4px',
    border: '1px solid #00d4ff',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  vehicleName: {
    color: '#00d4ff',
    margin: '0 0 10px 0',
  },
  vehicleInfo: {
    color: '#aaa',
    margin: '5px 0',
    fontSize: '13px',
  },
  selectedBadge: {
    backgroundColor: '#00ff00',
    color: '#000',
    padding: '5px 10px',
    borderRadius: '4px',
    fontWeight: 'bold',
  },
  notSelectedBadge: {
    backgroundColor: '#333',
    color: '#aaa',
    padding: '5px 10px',
    borderRadius: '4px',
    fontSize: '13px',
  },
  challansList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '15px',
  },
  challanCard: {
    backgroundColor: '#0a0a0a',
    padding: '20px',
    borderRadius: '4px',
    border: '1px solid #aa0000',
    display: 'flex',
    justifyContent: 'space-between',
  },
  challanType: {
    color: '#ff0000',
    margin: '0 0 10px 0',
  },
  challanDesc: {
    color: '#aaa',
    margin: '5px 0',
    fontSize: '13px',
  },
  challanDate: {
    color: '#666',
    margin: '5px 0',
    fontSize: '12px',
  },
  challanRight: {
    textAlign: 'right',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
  },
  challanAmount: {
    color: '#ff0000',
    fontSize: '24px',
    fontWeight: 'bold',
    margin: '0 0 10px 0',
  },
  payBtn: {
    padding: '8px 16px',
    backgroundColor: '#ffaa00',
    color: '#000',
    border: 'none',
    borderRadius: '4px',
    fontWeight: 'bold',
    cursor: 'pointer',
  },
  linkBtn: {
    background: 'none',
    border: 'none',
    color: '#00d4ff',
    cursor: 'pointer',
    textDecoration: 'underline',
    fontWeight: 'bold',
  },
};

export default DashboardPage;
