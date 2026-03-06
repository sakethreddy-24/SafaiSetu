// User data with notification preferences
const users = [
    {
        id: 1,
        name: 'Demo User',
        locationId: 1,
        isAdmin: false,
        preferences: {
            push: true,
            sms: false,
            phone: '+91-9876543210'
        }
    },
    {
        id: 2,
        name: 'Admin User',
        locationId: 1,
        isAdmin: true,
        preferences: {
            push: true,
            sms: true,
            phone: '+91-9123456789'
        }
    }
];

module.exports = users;
