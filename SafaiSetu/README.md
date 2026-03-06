# 🗑️ SafaiSetu — Smart Waste Collection Reminder App

> A real-time waste collection management system for rural villages, featuring live GPS vehicle tracking, ETA predictions, pre-arrival notifications, and multi-language support.

---

## 🎬 Live Demo Recording

> Full walkthrough of the app — user flow, admin dashboard, live tracking, and reporting.

![SafaiSetu Full Demo](../../.gemini/antigravity/brain/c4149ef1-100c-4351-9def-d396386d8681/safaisetu_full_demo_1772472316572.webp)

---

## 📸 Screenshots

### 1. Role Selection — Login Page
Choose between User and Admin access on app launch.

![Login Page](../../.gemini/antigravity/brain/c4149ef1-100c-4351-9def-d396386d8681/screenshot_1_login_page_1772472363186.png)

---

### 2. User Registration Form
Citizens register with their name, mobile, ward, and house number.

![User Form](../../.gemini/antigravity/brain/c4149ef1-100c-4351-9def-d396386d8681/screenshot_3_user_form_1772472398189.png)

---

### 3. Location / Ward Selection
User selects their village or ward (e.g., Nagulapally).

![Location Select](../../.gemini/antigravity/brain/c4149ef1-100c-4351-9def-d396386d8681/screenshot_4_location_select_1772472411881.png)

---

### 4. User Dashboard — Today's Schedule
Shows today's waste collection time, status badge, and waste segregation guide.

![User Dashboard](../../.gemini/antigravity/brain/c4149ef1-100c-4351-9def-d396386d8681/screenshot_5_user_dashboard_1772472448102.png)

---

### 5. Live Satellite Tracking Map (User View)
Real-time vehicle position on a satellite map with route markers.

![User Map](../../.gemini/antigravity/brain/c4149ef1-100c-4351-9def-d396386d8681/screenshot_6_user_map_1772472449727.png)

---

### 6. Report Missed Pickup
Users can flag a missed garbage collection. Limited to 1 report per day per user.

![Report Button](../../.gemini/antigravity/brain/c4149ef1-100c-4351-9def-d396386d8681/screenshot_7_report_button_1772472516207.png)

![Report Submitted](../../.gemini/antigravity/brain/c4149ef1-100c-4351-9def-d396386d8681/screenshot_8_report_submitted_1772472519529.png)

---

### 7. Admin Login
Secure admin login with Admin ID, password, and mobile verification.

![Admin Login](../../.gemini/antigravity/brain/c4149ef1-100c-4351-9def-d396386d8681/screenshot_9_admin_login_1772472570151.png)

---

### 8. Admin Dashboard — Overview
Full admin view: GPS tracking controls, live coordinate stream, status indicators.

![Admin Dashboard](../../.gemini/antigravity/brain/c4149ef1-100c-4351-9def-d396386d8681/screenshot_10_admin_dashboard_1772472579406.png)

---

### 9. Admin — Schedule Management & Missed Reports
Manage waste collection schedules and view user-submitted missed pickup reports.

![Admin Schedules & Reports](../../.gemini/antigravity/brain/c4149ef1-100c-4351-9def-d396386d8681/screenshot_11_admin_schedules_1772472581015.png)

---

### 10. Live Route Simulation — Vehicle Moving
Automated truck simulation follows the predefined route with real-time route progress bar.

![Tracking Simulation](../../.gemini/antigravity/brain/c4149ef1-100c-4351-9def-d396386d8681/screenshot_12_tracking_simulation_1772472653494.png)

---

### 11. ETA Badge & Route Progress
Real-time "🚛 Arriving in X min" badge + stop progress counter (e.g., "1 / 9 stops completed").

![ETA Badge](../../.gemini/antigravity/brain/c4149ef1-100c-4351-9def-d396386d8681/screenshot_13_eta_badge_1772472664149.png)

---

## 🚀 Features

| Feature | Description |
|---|---|
| 🗓️ **Schedule Management** | Admin adds/edits/deletes weekly waste collection schedules per village |
| 🗺️ **Live GPS Tracking** | Real-time satellite map with vehicle position via SSE streaming |
| ⏱️ **ETA Prediction** | "Arriving in X min" calculated from distance ÷ 10 km/h |
| 🔔 **Pre-Arrival Alert** | Push notification 30 seconds before truck arrives at each stop |
| 📊 **Route Progress Bar** | "X / N stops completed" with animated progress bar |
| 🚨 **Missed Pickup Report** | Users report missed collections (1/day limit, admin-viewable) |
| 🌐 **Multi-Language** | English / Hindi / Telugu UI support |
| 🔐 **Role-Based Auth** | JWT-secured admin access; one admin per village |

---

## 🏗️ Architecture

```
waste-collection-app/
├── backend/                  # Node.js + Express API
│   ├── server.js             # Main server, all API routes
│   ├── middleware/auth.js    # JWT admin authentication
│   ├── services/
│   │   ├── gpsTrackingService.js   # SSE-based live tracking
│   │   ├── authService.js          # Admin login & JWT
│   │   ├── notificationService.js  # Push/SMS triggers
│   │   └── proximityService.js     # Haversine proximity checks
│   ├── data/
│   │   ├── locations.js      # Village routes & stop coordinates
│   │   ├── schedules.js      # Collection schedule seed data
│   │   └── users.js          # Mock user notification prefs
│   └── utils/geoUtils.js     # Haversine distance math
│
└── frontend/                 # React + Vite SPA
    └── src/
        ├── components/
        │   ├── Dashboard.jsx          # User dashboard + map
        │   ├── AdminDashboard.jsx     # Admin controls + reports
        │   ├── LiveTrackingMap.jsx    # Leaflet satellite map + overlays
        │   ├── VehicleAlert.jsx       # Pre-arrival notification popup
        │   └── ...
        ├── hooks/
        │   ├── useGPSTracking.js      # SSE connection & live data
        │   └── useRouteSimulation.js  # Simulation physics + ETA + pre-arrival
        └── services/api.js            # Frontend API client
```

---

## ⚙️ Setup & Running

### Prerequisites
- Node.js 18+
- npm

### Backend
```bash
cd backend
npm install
node server.js
# Runs on http://localhost:5000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
# Runs on http://localhost:5173
```

---

## 🔑 Admin Credentials (Demo)

| Field | Value |
|---|---|
| Name | Saketh Reddy |
| Admin ID | TS1234EH |
| Password | admin123 |
| Assigned Village | Nagulapally |

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, React-Leaflet |
| Map Tiles | Esri World Imagery (satellite) |
| Backend | Node.js, Express |
| Auth | JWT (`jsonwebtoken`), bcrypt |
| Live Updates | Server-Sent Events (SSE) |
| Styling | Vanilla CSS (glassmorphism, dark mode) |

---

## 📄 License

MIT — Free for educational and community use.
