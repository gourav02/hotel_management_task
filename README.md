# Hotel Booking Management System

A full-stack Hotel Booking Management System built with **Node.js + Express + TypeScript** (backend) and **React 19 + TypeScript + PrimeReact** (frontend), backed by **MongoDB**.

---

## Tech Stack

### Backend
- **Node.js** + **Express** + **TypeScript**
- **MongoDB** + **Mongoose** (ODM)
- **express-validator** (request validation)
- **Jest** + **Supertest** + **mongodb-memory-server** (unit/integration tests)
- **morgan** (HTTP logging), **dotenv**, **cors**

### Frontend
- **React 19** + **Vite** + **TypeScript**
- **PrimeReact** + **PrimeFlex** + **PrimeIcons** (UI component library)
- **React Router v6** (client-side routing)
- **Axios** (HTTP client)
- **ExcelJS** + **file-saver** (Excel export)

---

## Project Structure

```
hotel_booking_task/
├── backend/
│   ├── src/
│   │   ├── config/        # MongoDB connection
│   │   ├── models/        # Mongoose models (User, Hotel, City, State, Booking)
│   │   ├── routes/        # Express routers (users, hotels, bookings, location)
│   │   ├── utils/         # Shared pagination helpers
│   │   ├── __tests__/     # Jest test suites
│   │   ├── app.ts         # Express app setup
│   │   └── server.ts      # Entry point
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/           # Axios API clients (users, hotels, bookings, location)
│   │   ├── components/    # Reusable components (Layout, ReusableTable, ReusableFilter)
│   │   ├── pages/         # Page components (UsersPage, HotelsPage, BookingsPage)
│   │   └── App.tsx        # Router setup
│   └── package.json
├── db_dump/               # MongoDB BSON dump (pre-seeded data)
├── start.sh               # One-command startup script
└── README.md
```

---

## Prerequisites

- **Node.js** v18+
- **npm** v9+
- **Docker Desktop** (for MongoDB via Docker — recommended)

> If you prefer a local MongoDB installation, ensure `mongod` is running on port `27017` and `mongorestore` is available in your PATH.

---

## Local Setup — Step by Step

### Option A: Quick Start (Docker + all services)

```bash
# From project root
chmod +x start.sh
./start.sh
```

This script will:
1. Start Docker Desktop
2. Start (or create) the `hotel_mongo` MongoDB container on port `27017`
3. Restore the DB dump if the container is new
4. Start the backend on `:5000`
5. Start the frontend on `:5173`

---

### Option B: Manual Setup

#### Step 1 — Start MongoDB via Docker

```bash
# First time only — create and start container
docker run -d --name hotel_mongo -p 27017:27017 mongo:7.0

# Subsequent times — just start the existing container
docker start hotel_mongo
```

#### Step 2 — Restore the Database Dump

```bash
# Copy dump into container and restore
docker cp ./db_dump hotel_mongo:/dump
docker exec hotel_mongo mongorestore --db=hotel_task --drop /dump/hotel_task
```

> Skip this step if the DB was already restored previously.

#### Step 3 — Backend Setup

```bash
cd backend
npm install
npm run dev
```

Backend starts on **http://localhost:5000**

Create a `backend/.env` file if needed (defaults work out of the box):
```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/hotel_task
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
```

#### Step 4 — Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Frontend starts on **http://localhost:5173**

Create a `frontend/.env` file if needed:
```env
VITE_API_BASE_URL=http://localhost:5000/api
```

---

## Running Tests

```bash
cd backend
npm test
```

Runs 30 tests across 3 suites (hotels, bookings, users) using an in-memory MongoDB instance — no running database required.

```bash
npm run test:coverage   # with coverage report
```

---

## API Reference

**Base URL:** `http://localhost:5000/api`

---

### `GET /api/users/getUserList`
Fetch users with pagination, filtering, and sorting.

| Param | Type | Description |
|---|---|---|
| `search` | string | Search by name, email, or phone |
| `page` | number | Page number (default: 1) |
| `limit` | number | Records per page (default: 10, max: 100) |
| `sortField` | string | Field to sort by (default: `createdAt`) |
| `sortOrder` | string | `asc` or `desc` (default: `desc`) |

**Response:** `{ data: User[], pagination: { total, page, limit, totalPages } }`

---

### `GET /api/hotels/getHotelList`
Fetch hotels with pagination, filtering (by state/city ObjectId), and sorting.

| Param | Type | Description |
|---|---|---|
| `search` | string | Search by hotel name (regex, case-insensitive) |
| `stateId` | ObjectId | Filter by state (MongoDB ObjectId) |
| `cityId` | ObjectId | Filter by city (MongoDB ObjectId) |
| `rating` | number | Filter by exact star rating (1–5) |
| `isActive` | boolean | Filter by active status (`true`/`false`) |
| `page` | number | Page number (default: 1) |
| `limit` | number | Records per page (default: 10) |
| `sortField` | string | Field to sort by |
| `sortOrder` | string | `asc` or `desc` |

Hotel documents are returned with `cityId` and `stateId` **populated** (name resolved from referenced collections).

---

### `GET /api/bookings/getBookings`
Fetch bookings with populated user and hotel details, pagination, filtering, and sorting.

| Param | Type | Description |
|---|---|---|
| `userId` | ObjectId | Filter by user |
| `hotelId` | ObjectId | Filter by hotel |
| `status` | number | `0`=Confirmed, `1`=Cancelled, `2`=Completed |
| `checkInFrom` | ISO date | Check-in range start |
| `checkInTo` | ISO date | Check-in range end |
| `download` | boolean | `true` returns all records without pagination (for Excel export) |
| `page` | number | Page number |
| `limit` | number | Records per page |
| `sortField` | string | Field to sort by (default: `checkInDate`) |
| `sortOrder` | string | `asc` or `desc` |

---

### `POST /api/bookings/createBooking`
Create a new booking.

**Request Body:**
```json
{
  "userId": "<MongoId>",
  "hotelId": "<MongoId>",
  "checkInDate": "2025-12-25T00:00:00.000Z",
  "guestCount": 2,
  "requirements": "Late check-in please"
}
```

**Business Rules enforced on the server:**
- Check-in date **cannot be in the past**
- Booking for **tomorrow is blocked after 9 PM** (current server time)
- **No duplicate bookings** for the same user + hotel + day (cancelled bookings excluded)
- Hotel must be **active** (`isActive: true`)
- Booking is created with status **CONFIRMED (0)** by default

**Response Codes:** `201` Created | `400` Validation/Business rule error | `404` User or Hotel not found | `409` Duplicate booking

---

### `POST /api/bookings/:bookingId/cancel`
Cancel a booking by ID.

- Returns `400` if already cancelled or completed
- Returns `404` if booking not found

---

### `GET /api/state`
Returns all states (used for filter dropdowns).

### `GET /api/city?stateId=<ObjectId>`
Returns cities. Optionally filtered by `stateId` (MongoDB ObjectId) for cascading city dropdown.

---

## Booking Status Reference

| Value | Label | Colour |
|---|---|---|
| `0` | Confirmed | Green |
| `1` | Cancelled | Red |
| `2` | Completed | Blue |

---

## Frontend Pages

### Users (`/users`)
- Paginated, sortable table of all users
- Search by name, email, or phone number

### Hotels (`/hotels`)
- Paginated, sortable table of hotels
- Filter by: name search, state (dropdown), city (cascading dropdown — updates when state is selected), rating, active status
- City/State names resolved from populated ObjectId references
- Star rating rendered as `★` characters

### Bookings (`/bookings`)
- Paginated, sortable table of bookings
- Filter by: user, hotel, status, check-in date range
- **New Booking** button opens a dialog form with fields: User, Hotel, Check-in Date, Guest Count, Special Requirements
  - Client-side field validation
  - Server-side business rule errors shown as toast messages
- View booking detail dialog (eye icon)
- **Download** button exports currently filtered bookings to `.xlsx` (Excel) via ExcelJS
