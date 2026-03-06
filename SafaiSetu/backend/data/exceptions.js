// Schedule exceptions (one-off overrides)
// These take priority over normal schedules

const exceptions = [
    {
        id: 1,
        originalDate: '2026-01-26', // Republic Day moved
        newDate: '2026-01-27',      // To next day
        locationId: 1,
        wasteType: 'All',           // Affects all waste types
        reason: 'Republic Day rescheduled'
    },
    {
        id: 2,
        originalDate: '2026-01-23',
        newDate: null,              // null means cancelled, no reschedule
        locationId: 2,
        wasteType: 'All',
        reason: 'Holiday - collection cancelled'
    }
];

module.exports = exceptions;
