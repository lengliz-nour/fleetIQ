# 🚗 DriveElite — Premium Car Rental Frontend

A complete, production-ready React (Vite) frontend for a car rental system. Built with a dark luxury aesthetic, full routing, and mock services.

---

## 🚀 Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Copy environment config (optional — app works offline with mock data)
cp .env.example .env

# 3. Start dev server
npm run dev
```

Open http://localhost:5173

---

## 🔑 Demo Credentials

| Role       | Email                  | Password |
|------------|------------------------|----------|
| Client     | client@test.tn         | test123  |
| Admin      | admin.tunis@fleetiq.tn | admin123 |
| SuperAdmin | superadmin@fleetiq.tn  | admin123 |

> Use the **Quick Demo** buttons on the Login page.

---

## 📁 Project Structure

```
src/
├── assets/              # Static assets
├── components/
│   ├── common/
│   │   ├── VehicleCard.jsx     # Reusable vehicle card
│   │   ├── VehicleCard.css
│   │   └── UI.jsx              # LoadingSpinner, EmptyState, StatCard, Toast, PageHeader
│   └── layout/
│       ├── Navbar.jsx          # Responsive navbar with user dropdown
│       └── Navbar.css
├── context/
│   └── AuthContext.jsx         # Global auth state (login, logout, register)
├── hooks/
│   ├── useVehicles.js          # Data-fetching hooks for vehicles
│   └── useToast.js             # Toast notification hook
├── pages/
│   ├── Home.jsx / .css         # Landing page with hero, categories, features
│   ├── Login.jsx               # Login form with demo buttons
│   ├── Register.jsx            # Registration form
│   ├── Auth.css                # Shared auth styles
│   ├── Vehicles.jsx / .css     # Vehicle listing with filters
│   ├── VehicleDetail.jsx / .css # Single vehicle detail with gallery
│   ├── Reservation.jsx / .css  # 2-step reservation form
│   ├── Payment.jsx / .css      # Payment simulation (card / transfer / cash)
│   ├── MyReservations.jsx / .css # Client reservation history
│   ├── Profile.jsx / .css      # User profile + loyalty points
│   └── AdminDashboard.jsx / .css   # Admin: stats, vehicles, reservations
├── routes/
│   └── ProtectedRoute.jsx      # ProtectedRoute, AdminRoute, GuestRoute
├── services/
│   ├── api.js                  # Axios instance + interceptors
│   ├── authService.js          # Login, register, profile (with mock fallback)
│   ├── vehicleService.js       # CRUD + mock vehicle data
│   ├── reservationService.js   # Reservation CRUD + price calculator
│   └── paymentService.js       # Payment simulation
├── App.jsx                     # Root router
├── index.css                   # Global design tokens + utilities
└── main.jsx                    # Entry point
```

---

## ✨ Features

### 🔐 Authentication
- Login & Register with form validation
- JWT token stored in localStorage
- Role-based access: `client` / `admin`
- Auto-redirect after login

### 🚗 Vehicle Listing
- Filter by category, transmission, price range, availability
- Search by make / model
- Responsive 4-column grid
- Animated cards with hover effects

### 📋 Reservation System
- 2-step booking flow (Trip Details → Review)
- Live price calculation
- One-way rental option (+50€ fee)
- Agency selection

### 💳 Payment
- 3 payment methods: Credit Card, Bank Transfer, Cash on Pickup
- Card number formatting, expiry masking
- Success confirmation screen
- Simulated processing with loading state

### 👤 User Profile
- Edit personal info (name, phone, license)
- Loyalty points with tier system (Bronze / Silver / Gold)
- Quick stats panel

### 📊 Admin Dashboard
- Stats: total vehicles, availability, reservations, revenue
- Vehicle management table with delete
- Reservation management with confirm/cancel actions
- Tabbed interface (Overview / Vehicles / Reservations)

---

## 🔌 Backend Integration

The app works fully **offline with mock data**. To connect your backend:

1. Set `VITE_API_URL=http://your-api.com/api` in `.env`
2. Ensure your Express API matches these endpoints:

| Method | Endpoint                    | Description          |
|--------|-----------------------------|----------------------|
| POST   | `/api/auth/login`           | Login                |
| POST   | `/api/auth/register`        | Register             |
| GET    | `/api/auth/profile`         | Get profile          |
| PUT    | `/api/auth/profile`         | Update profile       |
| GET    | `/api/vehicles`             | List vehicles        |
| GET    | `/api/vehicles/:id`         | Get single vehicle   |
| POST   | `/api/vehicles`             | Create vehicle       |
| PUT    | `/api/vehicles/:id`         | Update vehicle       |
| DELETE | `/api/vehicles/:id`         | Delete vehicle       |
| GET    | `/api/reservations/my`      | My reservations      |
| GET    | `/api/reservations`         | All reservations     |
| POST   | `/api/reservations`         | Create reservation   |
| PATCH  | `/api/reservations/:id/cancel`   | Cancel reservation |
| PATCH  | `/api/reservations/:id/confirm`  | Confirm reservation |
| POST   | `/api/payments`             | Process payment      |

---

## 🎨 Design System

| Token              | Value                      |
|--------------------|----------------------------|
| `--bg-primary`     | `#0a0a0f` (near-black)     |
| `--accent`         | `#e8c547` (gold)           |
| `--green`          | `#47e89a`                  |
| `--red`            | `#e84747`                  |
| `--font-display`   | Syne (headings)            |
| `--font-body`      | DM Sans (body)             |

---

## 🛠️ Tech Stack

- **React 18** + **Vite 6**
- **React Router v7**
- **Axios** (API calls with interceptors)
- **Lucide React** (icons)
- **Context API** (auth state)
- **CSS Custom Properties** (design tokens)
- **Google Fonts** (Syne + DM Sans)

---

## 📦 Build

```bash
npm run build    # Production build → dist/
npm run preview  # Preview production build
```
