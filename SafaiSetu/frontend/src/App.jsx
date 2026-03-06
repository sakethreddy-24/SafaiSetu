import { useState, useEffect } from 'react';
import LocationSelector from './components/LocationSelector';
import Dashboard from './components/Dashboard';
import AdminDashboard from './components/AdminDashboard';
import LoginPage from './components/LoginPage';
import LanguageSwitcher from './components/LanguageSwitcher';
import { useLanguage } from './i18n/LanguageContext';
import './App.css';

function App() {
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const { t } = useLanguage();

  // Check for existing session on mount
  useEffect(() => {
    const savedUser = localStorage.getItem('safaisetu_user');
    const savedAdmin = localStorage.getItem('safaisetu_admin');

    if (savedAdmin) {
      try {
        setCurrentUser(JSON.parse(savedAdmin));
      } catch (e) {
        localStorage.removeItem('safaisetu_admin');
      }
    } else if (savedUser) {
      try {
        setCurrentUser(JSON.parse(savedUser));
      } catch (e) {
        localStorage.removeItem('safaisetu_user');
      }
    }

    setIsLoading(false);
  }, []);

  const handleLocationSelect = (location) => {
    setSelectedLocation(location);
  };

  const handleChangeLocation = () => {
    setSelectedLocation(null);
  };

  const handleUserLogin = (userData) => {
    setCurrentUser(userData);
  };

  const handleAdminLogin = (adminData) => {
    setCurrentUser(adminData);
  };

  const handleLogout = () => {
    localStorage.removeItem('safaisetu_user');
    localStorage.removeItem('safaisetu_admin');
    setCurrentUser(null);
    setSelectedLocation(null);
  };

  // Loading state
  if (isLoading) {
    return <div className="loading">Loading...</div>;
  }

  // Not logged in - show login page
  if (!currentUser) {
    return (
      <div className="app">
        <header className="app-header">
          <div className="logo-container">
            <img src="/safaisetu_logo.png" alt="SafaiSetu Logo" className="app-logo" />
          </div>
          <div className="top-controls">
            <LanguageSwitcher />
          </div>
        </header>

        <div className="tagline-banner">
          <p className="tagline-line1">{t('taglineLine1')}</p>
          <p className="tagline-line2">{t('taglineLine2')}</p>
        </div>

        <LoginPage
          onUserLogin={handleUserLogin}
          onAdminLogin={handleAdminLogin}
        />
      </div>
    );
  }

  // Admin dashboard
  if (currentUser.role === 'admin') {
    return (
      <div className="app">
        <header className="app-header">
          <div className="logo-container">
            <img src="/safaisetu_logo.png" alt="SafaiSetu Logo" className="app-logo" />
          </div>
          <div className="top-controls">
            <div className="user-info">
              <span className="user-info-icon">🔧</span>
              <div className="user-info-details">
                <span className="user-info-name">{currentUser.name}</span>
                <span className="user-info-role">Admin</span>
              </div>
            </div>
            <LanguageSwitcher />
            <button className="logout-button" onClick={handleLogout}>
              {t('logout') || 'Logout'}
            </button>
          </div>
        </header>

        <div className="tagline-banner">
          <p className="tagline-line1">{t('taglineLine1')}</p>
          <p className="tagline-line2">{t('taglineLine2')}</p>
        </div>

        <AdminDashboard onBack={handleLogout} />
      </div>
    );
  }

  // User dashboard
  return (
    <div className="app">
      <header className="app-header">
        <div className="logo-container">
          <img src="/safaisetu_logo.png" alt="SafaiSetu Logo" className="app-logo" />
        </div>
        <div className="top-controls">
          <div className="user-info">
            <span className="user-info-icon">👤</span>
            <div className="user-info-details">
              <span className="user-info-name">{currentUser.name}</span>
              <span className="user-info-role">{currentUser.wardNumber}</span>
            </div>
          </div>
          <LanguageSwitcher />
          <button className="logout-button" onClick={handleLogout}>
            {t('logout') || 'Logout'}
          </button>
        </div>
      </header>

      <div className="tagline-banner">
        <p className="tagline-line1">{t('taglineLine1')}</p>
        <p className="tagline-line2">{t('taglineLine2')}</p>
      </div>

      {!selectedLocation ? (
        <LocationSelector onLocationSelect={handleLocationSelect} />
      ) : (
        <Dashboard
          location={selectedLocation}
          onChangeLocation={handleChangeLocation}
        />
      )}
    </div>
  );
}

export default App;
