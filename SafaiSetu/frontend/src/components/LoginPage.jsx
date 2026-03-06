import { useState } from 'react';
import UserLoginForm from './UserLoginForm';
import AdminLoginForm from './AdminLoginForm';
import { useLanguage } from '../i18n/LanguageContext';
import './LoginPage.css';

function LoginPage({ onUserLogin, onAdminLogin }) {
    const [selectedRole, setSelectedRole] = useState(null);
    const { t } = useLanguage();

    const handleBack = () => {
        setSelectedRole(null);
    };

    // Role selection screen
    if (!selectedRole) {
        return (
            <div className="login-page">
                <div className="login-container">
                    <div className="login-header">
                        <h1>🗑️ SafaiSetu</h1>
                        <p className="login-subtitle">{t('loginWelcome') || 'Welcome! Please select your role to continue.'}</p>
                    </div>

                    <div className="role-selection">
                        <h2>{t('selectRole') || 'Select Your Role'}</h2>
                        <div className="role-cards">
                            <button
                                className="role-card user-role"
                                onClick={() => setSelectedRole('user')}
                            >
                                <div className="role-icon">👤</div>
                                <h3>{t('userRole') || 'User'}</h3>
                                <p>{t('userRoleDesc') || 'View collection schedules for your area'}</p>
                            </button>

                            <button
                                className="role-card admin-role"
                                onClick={() => setSelectedRole('admin')}
                            >
                                <div className="role-icon">🔧</div>
                                <h3>{t('adminRole') || 'Admin'}</h3>
                                <p>{t('adminRoleDesc') || 'Manage schedules and system settings'}</p>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // User login form
    if (selectedRole === 'user') {
        return (
            <div className="login-page">
                <div className="login-container">
                    <UserLoginForm
                        onLogin={onUserLogin}
                        onBack={handleBack}
                    />
                </div>
            </div>
        );
    }

    // Admin login form
    if (selectedRole === 'admin') {
        return (
            <div className="login-page">
                <div className="login-container">
                    <AdminLoginForm
                        onLogin={onAdminLogin}
                        onBack={handleBack}
                    />
                </div>
            </div>
        );
    }

    return null;
}

export default LoginPage;
