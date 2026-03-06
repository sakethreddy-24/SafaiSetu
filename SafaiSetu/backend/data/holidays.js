// Holidays data
// Collections are skipped on these dates

const holidays = [
    {
        id: 1,
        date: '2026-01-26',
        name: 'Republic Day',
        affectedLocations: [1, 2, 3, 4] // All locations affected
    },
    {
        id: 2,
        date: '2026-08-15',
        name: 'Independence Day',
        affectedLocations: [1, 2, 3, 4]
    },
    {
        id: 3,
        date: '2026-10-02',
        name: 'Gandhi Jayanti',
        affectedLocations: [1, 2, 3, 4]
    },
    {
        id: 4,
        date: '2026-01-23',
        name: 'Test Holiday (Tomorrow)',
        affectedLocations: [1, 2]
    }
];

module.exports = holidays;
