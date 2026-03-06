import { useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';

const API_BASE = 'http://localhost:5000/api';

function AdminLoginForm({ onLogin, onBack }) {
    const { t } = useLanguage();
    const [formData, setFormData] = useState({
        name: '',
        adminId: '',
        mobileNumber: '',
        age: '',
        password: ''
    });
    const [errors, setErrors] = useState({});
    const [isSubmitting, setIsSubmitting] = useState(false);

    const validateForm = () => {
        const newErrors = {};

        // Name validation
        if (!formData.name.trim()) {
            newErrors.name = t('nameRequired') || 'Name is required';
        }

        // Admin ID validation
        if (!formData.adminId.trim()) {
            newErrors.adminId = t('adminIdRequired') || 'Admin ID is required';
        }

        // Mobile number validation (10 digits)
        const mobileRegex = /^[6-9]\d{9}$/;
        if (!formData.mobileNumber) {
            newErrors.mobileNumber = t('mobileRequired') || 'Mobile number is required';
        } else if (!mobileRegex.test(formData.mobileNumber)) {
            newErrors.mobileNumber = t('mobileInvalid') || 'Enter a valid 10-digit mobile number';
        }

        // Age validation
        const ageNum = parseInt(formData.age);
        if (!formData.age) {
            newErrors.age = t('ageRequired') || 'Age is required';
        } else if (isNaN(ageNum) || ageNum < 18 || ageNum > 100) {
            newErrors.age = t('ageInvalid') || 'Age must be between 18 and 100';
        }

        // Password validation
        if (!formData.password) {
            newErrors.password = t('passwordRequired') || 'Password is required';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
        // Clear error on change
        if (errors[name]) {
            setErrors(prev => ({ ...prev, [name]: '' }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!validateForm()) return;

        setIsSubmitting(true);

        try {
            // Validate admin credentials with backend
            const response = await fetch(`${API_BASE}/auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    adminId: formData.adminId.toUpperCase(),
                    password: formData.password
                })
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                setErrors({ submit: data.error || t('invalidAdminCredentials') || 'Invalid Admin ID or password' });
                return;
            }

            const adminData = {
                ...data.admin,
                name: formData.name,
                mobileNumber: formData.mobileNumber,
                age: parseInt(formData.age),
                role: 'admin',
                token: data.token,
                loginTime: new Date().toISOString()
            };

            // Persist to localStorage
            localStorage.setItem('safaisetu_admin', JSON.stringify(adminData));

            onLogin(adminData);
        } catch (error) {
            console.error('Admin login error:', error);
            setErrors({ submit: t('loginError') || 'Login failed. Please check your connection and try again.' });
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="login-form-container">
            <button className="back-button" onClick={onBack}>
                ← {t('back') || 'Back'}
            </button>

            <div className="form-header">
                <div className="form-icon">🔧</div>
                <h2>{t('adminLogin') || 'Admin Login'}</h2>
                <p>{t('adminLoginDesc') || 'Enter your credentials to access admin dashboard'}</p>
            </div>

            <form onSubmit={handleSubmit} className="login-form">
                <div className="form-group">
                    <label htmlFor="name">{t('name') || 'Name'} *</label>
                    <input
                        type="text"
                        id="name"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        placeholder={t('namePlaceholder') || 'Enter your full name'}
                        className={errors.name ? 'error' : ''}
                    />
                    {errors.name && <span className="error-message">{errors.name}</span>}
                </div>

                <div className="form-group">
                    <label htmlFor="adminId">{t('adminId') || 'Admin ID'} *</label>
                    <input
                        type="text"
                        id="adminId"
                        name="adminId"
                        value={formData.adminId}
                        onChange={handleChange}
                        placeholder="TS1234EH"
                        className={errors.adminId ? 'error' : ''}
                    />
                    {errors.adminId && <span className="error-message">{errors.adminId}</span>}
                </div>

                <div className="form-group">
                    <label htmlFor="password">{t('password') || 'Password'} *</label>
                    <input
                        type="password"
                        id="password"
                        name="password"
                        value={formData.password}
                        onChange={handleChange}
                        placeholder="••••••••"
                        className={errors.password ? 'error' : ''}
                    />
                    {errors.password && <span className="error-message">{errors.password}</span>}
                </div>

                <div className="form-row">
                    <div className="form-group">
                        <label htmlFor="mobileNumber">{t('mobileNumber') || 'Mobile Number'} *</label>
                        <input
                            type="tel"
                            id="mobileNumber"
                            name="mobileNumber"
                            value={formData.mobileNumber}
                            onChange={handleChange}
                            placeholder="9876543210"
                            maxLength={10}
                            className={errors.mobileNumber ? 'error' : ''}
                        />
                        {errors.mobileNumber && <span className="error-message">{errors.mobileNumber}</span>}
                    </div>

                    <div className="form-group">
                        <label htmlFor="age">{t('age') || 'Age'} *</label>
                        <input
                            type="number"
                            id="age"
                            name="age"
                            value={formData.age}
                            onChange={handleChange}
                            placeholder="30"
                            min={18}
                            max={100}
                            className={errors.age ? 'error' : ''}
                        />
                        {errors.age && <span className="error-message">{errors.age}</span>}
                    </div>
                </div>

                {errors.submit && <div className="submit-error">{errors.submit}</div>}

                <button
                    type="submit"
                    className="submit-button admin-submit"
                    disabled={isSubmitting}
                >
                    {isSubmitting ? (t('loggingIn') || 'Logging in...') : (t('login') || 'Login')}
                </button>
            </form>
        </div>
    );
}

export default AdminLoginForm;
