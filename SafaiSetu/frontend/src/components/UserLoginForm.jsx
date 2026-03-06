import { useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';

function UserLoginForm({ onLogin, onBack }) {
    const { t } = useLanguage();
    const [formData, setFormData] = useState({
        name: '',
        mobileNumber: '',
        wardNumber: '',
        houseNumber: ''
    });
    const [errors, setErrors] = useState({});
    const [isSubmitting, setIsSubmitting] = useState(false);

    const validateForm = () => {
        const newErrors = {};

        // Name validation
        if (!formData.name.trim()) {
            newErrors.name = t('nameRequired') || 'Name is required';
        }

        // Mobile number validation (10 digits)
        const mobileRegex = /^[6-9]\d{9}$/;
        if (!formData.mobileNumber) {
            newErrors.mobileNumber = t('mobileRequired') || 'Mobile number is required';
        } else if (!mobileRegex.test(formData.mobileNumber)) {
            newErrors.mobileNumber = t('mobileInvalid') || 'Enter a valid 10-digit mobile number';
        }

        // Ward number validation (W-01, W-02, etc.)
        const wardRegex = /^W-\d{2}$/;
        if (!formData.wardNumber) {
            newErrors.wardNumber = t('wardRequired') || 'Ward number is required';
        } else if (!wardRegex.test(formData.wardNumber.toUpperCase())) {
            newErrors.wardNumber = t('wardInvalid') || 'Ward number must be in format W-01, W-02, etc.';
        }

        // House number validation
        if (!formData.houseNumber.trim()) {
            newErrors.houseNumber = t('houseRequired') || 'House number is required';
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
            const userData = {
                ...formData,
                wardNumber: formData.wardNumber.toUpperCase(),
                role: 'user',
                loginTime: new Date().toISOString()
            };

            // Persist to localStorage
            localStorage.setItem('safaisetu_user', JSON.stringify(userData));

            onLogin(userData);
        } catch (error) {
            console.error('Login error:', error);
            setErrors({ submit: t('loginError') || 'Login failed. Please try again.' });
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
                <div className="form-icon">👤</div>
                <h2>{t('userLogin') || 'User Login'}</h2>
                <p>{t('userLoginDesc') || 'Enter your details to access collection schedules'}</p>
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

                <div className="form-row">
                    <div className="form-group">
                        <label htmlFor="wardNumber">{t('wardNumber') || 'Ward Number'} *</label>
                        <input
                            type="text"
                            id="wardNumber"
                            name="wardNumber"
                            value={formData.wardNumber}
                            onChange={handleChange}
                            placeholder="W-01"
                            maxLength={4}
                            className={errors.wardNumber ? 'error' : ''}
                        />
                        {errors.wardNumber && <span className="error-message">{errors.wardNumber}</span>}
                    </div>

                    <div className="form-group">
                        <label htmlFor="houseNumber">{t('houseNumber') || 'House Number'} *</label>
                        <input
                            type="text"
                            id="houseNumber"
                            name="houseNumber"
                            value={formData.houseNumber}
                            onChange={handleChange}
                            placeholder="H.No 123"
                            className={errors.houseNumber ? 'error' : ''}
                        />
                        {errors.houseNumber && <span className="error-message">{errors.houseNumber}</span>}
                    </div>
                </div>

                {errors.submit && <div className="submit-error">{errors.submit}</div>}

                <button
                    type="submit"
                    className="submit-button"
                    disabled={isSubmitting}
                >
                    {isSubmitting ? (t('loggingIn') || 'Logging in...') : (t('login') || 'Login')}
                </button>
            </form>
        </div>
    );
}

export default UserLoginForm;
