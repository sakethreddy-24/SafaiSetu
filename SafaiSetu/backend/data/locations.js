const locations = [
    {
        id: 1,
        name: 'Nagulapally',
        area: 'Village Road',
        center: [17.869284, 78.456124],
        route: [
            [17.868609, 78.457229],
            [17.868547, 78.457015],
            [17.868411, 78.456587],
            [17.868367, 78.455988],
            [17.868403, 78.455398],
            [17.868612, 78.454995],
            [17.869582, 78.455317],
            [17.869368, 78.456111],
            [17.869163, 78.456884]
        ],
        stops: [
            { id: 101, name: 'Stop 1: Start Point', lat: 17.868609, lng: 78.457229, type: 'start' },
            { id: 102, name: 'Stop 2', lat: 17.868547, lng: 78.457015, type: 'regular' },
            { id: 103, name: 'Stop 3', lat: 17.868411, lng: 78.456587, type: 'regular' },
            { id: 104, name: 'Stop 4', lat: 17.868367, lng: 78.455988, type: 'regular' },
            { id: 105, name: 'Stop 5', lat: 17.868403, lng: 78.455398, type: 'regular' },
            { id: 106, name: 'Stop 6', lat: 17.868612, lng: 78.454995, type: 'regular' },
            { id: 107, name: 'Stop 7', lat: 17.869582, lng: 78.455317, type: 'regular' },
            { id: 108, name: 'Stop 8', lat: 17.869368, lng: 78.456111, type: 'regular' },
            { id: 109, name: 'Stop 9: End Point', lat: 17.869163, lng: 78.456884, type: 'end' }
        ]
    },
    {
        id: 2,
        name: 'Suburb North',
        area: 'Zone B'
    },
    {
        id: 3,
        name: 'Suburb South',
        area: 'Zone C'
    },
    {
        id: 4,
        name: 'Industrial Park',
        area: 'Zone D'
    }
];

module.exports = locations;
