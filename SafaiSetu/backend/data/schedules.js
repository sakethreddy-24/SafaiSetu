// Waste collection schedules
// dayOfWeek: 0 = Sunday, 1 = Monday, 2 = Tuesday, 3 = Wednesday, 4 = Thursday, 5 = Friday, 6 = Saturday

const schedules = [
    // Downtown (Location ID: 1)
    {
        id: 1,
        locationId: 1,
        wasteType: 'General',
        dayOfWeek: 1, // Monday
        time: '08:00'
    },
    {
        id: 2,
        locationId: 1,
        wasteType: 'Recycling',
        dayOfWeek: 4, // Thursday
        time: '09:00'
    },
    {
        id: 3,
        locationId: 1,
        wasteType: 'Organic',
        dayOfWeek: 6, // Saturday
        time: '07:30'
    },

    // Suburb North (Location ID: 2)
    {
        id: 4,
        locationId: 2,
        wasteType: 'General',
        dayOfWeek: 2, // Tuesday
        time: '08:30'
    },
    {
        id: 5,
        locationId: 2,
        wasteType: 'Recycling',
        dayOfWeek: 5, // Friday
        time: '09:30'
    },

    // Suburb South (Location ID: 3)
    {
        id: 6,
        locationId: 3,
        wasteType: 'General',
        dayOfWeek: 3, // Wednesday
        time: '08:00'
    },
    {
        id: 7,
        locationId: 3,
        wasteType: 'Recycling',
        dayOfWeek: 4, // Thursday
        time: '10:00'
    },
    {
        id: 8,
        locationId: 3,
        wasteType: 'Organic',
        dayOfWeek: 0, // Sunday
        time: '07:00'
    },

    // Industrial Park (Location ID: 4)
    {
        id: 9,
        locationId: 4,
        wasteType: 'General',
        dayOfWeek: 1, // Monday
        time: '06:00'
    },
    {
        id: 10,
        locationId: 4,
        wasteType: 'General',
        dayOfWeek: 4, // Thursday
        time: '06:00'
    }
];

module.exports = schedules;
