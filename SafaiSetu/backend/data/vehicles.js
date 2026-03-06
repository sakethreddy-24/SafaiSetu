// Government Vehicle Data
// Each vehicle has a unique ID, assigned location, and GPS tracking capability

const vehicles = [
    {
        vehicleId: 'TS1234EH',
        name: 'Downtown Truck 1',
        assignedLocation: 1,
        lastLatitude: null,
        lastLongitude: null,
        lastUpdatedAt: null,
        status: 'ACTIVE',
        token: 'vh-token-ts1234eh-secret'
    },
    {
        vehicleId: 'TS5678AB',
        name: 'Suburb North Van',
        assignedLocation: 2,
        lastLatitude: null,
        lastLongitude: null,
        lastUpdatedAt: null,
        status: 'ACTIVE',
        token: 'vh-token-ts5678ab-secret'
    },
    {
        vehicleId: 'TS9012CD',
        name: 'Suburb South Truck',
        assignedLocation: 3,
        lastLatitude: null,
        lastLongitude: null,
        lastUpdatedAt: null,
        status: 'ACTIVE',
        token: 'vh-token-ts9012cd-secret'
    },
    {
        vehicleId: 'TS3456EF',
        name: 'Industrial Collector',
        assignedLocation: 4,
        lastLatitude: null,
        lastLongitude: null,
        lastUpdatedAt: null,
        status: 'INACTIVE',
        token: 'vh-token-ts3456ef-secret'
    }
];

module.exports = vehicles;
