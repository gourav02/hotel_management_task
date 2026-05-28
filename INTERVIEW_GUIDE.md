# Hotel Booking Management System — Interview Reference Guide

> Complete end-to-end technical walkthrough. Every layer, every decision, every follow-up question covered.

---

## Table of Contents

1. [System Architecture](#1-system-architecture)
2. [Tech Stack — Why Each Choice](#2-tech-stack--why-each-choice)
3. [Database Design (MongoDB)](#3-database-design-mongodb)
4. [Backend Deep Dive](#4-backend-deep-dive)
5. [Frontend Deep Dive](#5-frontend-deep-dive)
6. [End-to-End Request Flows](#6-end-to-end-request-flows)
7. [Business Rules — Implementation Detail](#7-business-rules--implementation-detail)
8. [Testing Strategy](#8-testing-strategy)
9. [Key Design Decisions & Trade-offs](#9-key-design-decisions--trade-offs)
10. [Common Interview Q&A](#10-common-interview-qa)

---

## 1. System Architecture

```
┌──────────────────────────────────────────────────────────┐
│                    Browser (React SPA)                   │
│  React 19 + Vite + TypeScript + PrimeReact + Axios      │
│  Routing: React Router v6 (client-side, no page reload) │
└───────────────────────┬──────────────────────────────────┘
                        │ HTTP REST (JSON)
                        │ Axios → http://localhost:5000/api
                        ↓
┌──────────────────────────────────────────────────────────┐
│               Express API Server (:5000)                 │
│  Node.js + Express + TypeScript                         │
│  Middleware: CORS, morgan (logging), express.json()     │
│  Routes: /api/users  /api/hotels  /api/bookings  /api   │
└───────────────────────┬──────────────────────────────────┘
                        │ Mongoose ODM
                        ↓
┌──────────────────────────────────────────────────────────┐
│              MongoDB (:27017) via Docker                 │
│  Database: hotel_task                                   │
│  Collections: users, hotels, bookings, cities, states   │
└──────────────────────────────────────────────────────────┘
```

**Pattern:** Standard 3-tier MVC (Model–View–Controller) adapted for REST:
- **Model** → Mongoose schemas in `backend/src/models/`
- **Controller** → Route handlers in `backend/src/routes/`
- **View** → React pages + components in `frontend/src/`

**No authentication** — out of scope for this assessment. CORS is locked to `http://localhost:5173` only.

---

## 2. Tech Stack — Why Each Choice

### Backend

| Package | Purpose | Why |
|---|---|---|
| `express` | HTTP server framework | Minimal, widely used, easy routing |
| `typescript` | Static typing | Catches type errors at compile time, better IDE support |
| `mongoose` | MongoDB ODM | Schema definition, validation, `.populate()`, TypeScript generics |
| `express-validator` | Request body validation | Declarative validation middleware, returns structured error arrays |
| `cors` | Cross-Origin Resource Sharing | Required because frontend (`:5173`) and backend (`:5000`) are different origins |
| `morgan` | HTTP request logging | Dev-time visibility into requests |
| `dotenv` | Environment variables | Keeps secrets/config out of code |
| `ts-node-dev` | Dev server with hot reload | Restarts on file change, compiles TypeScript on-the-fly |
| `jest` + `supertest` | Testing | Jest = test runner/assertions, Supertest = HTTP integration testing without starting a real server |
| `mongodb-memory-server` | In-memory MongoDB for tests | No real DB needed for tests, fully isolated, fast |

### Frontend

| Package | Purpose | Why |
|---|---|---|
| `react 19` + `vite` | UI framework + build tool | Vite is significantly faster than CRA (esbuild-based), React 19 is latest stable |
| `typescript` | Static typing | Same reason as backend — type safety across API contracts |
| `primereact` | UI component library | Rich component set: DataTable, Dropdown, Calendar, Dialog, Toast, Tag out of the box |
| `primeflex` | CSS utility classes | PrimeReact's companion utility CSS (like Tailwind but tailored for PrimeReact) |
| `primeicons` | Icon set | Bundled icons used by PrimeReact components |
| `react-router-dom v6` | Client-side routing | Declarative nested routes, `<Outlet>` for layout wrapping |
| `axios` | HTTP client | Interceptors, base URL config, cleaner than raw `fetch` |
| `exceljs` | Excel generation | In-browser Excel workbook creation with full styling control |
| `file-saver` | Browser file download | Triggers download from a `Blob` without a server round-trip |

---

## 3. Database Design (MongoDB)

### Collections & Schemas

#### `users`
```
{
  _id: ObjectId,
  name: String (required),
  email: String (required, unique, lowercase),
  phone: String (required),
  address: String (optional),
  createdAt: Date,   ← auto by Mongoose timestamps
  updatedAt: Date
}
```
- `email` has a **unique index** enforced at the database level (not just app level)
- `lowercase: true` on email ensures `User@example.com` and `user@example.com` are treated the same

#### `states`
```
{
  _id: ObjectId,
  name: String (required),
  createdAt: Date,
  updatedAt: Date
}
```
- Simple lookup collection. Used as a reference target for `cities` and `hotels`.

#### `cities`
```
{
  _id: ObjectId,
  name: String (required),
  stateId: ObjectId → ref: 'State',
  createdAt: Date,
  updatedAt: Date
}
```
- `stateId` is a **foreign key** (ObjectId reference) to the `states` collection
- This enables cascading city filter: `City.find({ stateId: <ObjectId> })`

#### `hotels`
```
{
  _id: ObjectId,
  name: String (required),
  location: String (required),    ← street/area address
  cityId: ObjectId → ref: 'City',
  stateId: ObjectId → ref: 'State',
  rating: Number (1–5, required),
  amenities: [String],
  pricePerNight: Number (min: 0, required),
  description: String (optional),
  isActive: Boolean (default: true),
  createdAt: Date,
  updatedAt: Date
}
```
- Both `cityId` and `stateId` are ObjectId refs — allows `.populate()` to resolve names
- `isActive` controls whether a hotel can accept new bookings
- `rating` is a number (not an array of reviews) — simplified for this system

#### `bookings`
```
{
  _id: ObjectId,
  userId: ObjectId → ref: 'User',
  hotelId: ObjectId → ref: 'Hotel',
  checkInDate: Date (required),
  numberOfGuests: Number (min: 1, required),
  status: Number (enum: 0 | 1 | 2, default: 0),
  bookingDate: Date (default: Date.now),
  specialRequests: String (optional),
  createdAt: Date,
  updatedAt: Date
}
```
- `status` is stored as a **number**: `0=CONFIRMED`, `1=CANCELLED`, `2=COMPLETED`
- `bookingDate` = when the booking was made. `checkInDate` = when the guest checks in.
- `userId` and `hotelId` are ObjectId refs — `.populate()` resolves full user/hotel objects in API responses

### Entity Relationship Diagram

```
states ──< cities ──< hotels ──< bookings >── users
  1:N          1:N         1:N            N:1
```

### Why ObjectId References Instead of Embedding?

| Approach | Pro | Con |
|---|---|---|
| **References (used here)** | No data duplication, city/state name changes propagate automatically, enables populate | Extra query to resolve |
| Embedding city/state string | Simpler reads | Name changes require updating every hotel document, no relational integrity |

---

## 4. Backend Deep Dive

### Entry Point Flow

```
server.ts
  → connectDB()          reads MONGODB_URI from .env, calls mongoose.connect()
  → app.listen(5000)     starts HTTP server after DB is confirmed connected
```

### `app.ts` — Express Setup

```typescript
app.use(cors({ origin: 'http://localhost:5173' }))   // whitelist frontend origin
app.use(morgan('dev'))                                // log: GET /api/hotels 200 12ms
app.use(express.json())                              // parse JSON request bodies
app.use(express.urlencoded({ extended: true }))     // parse form-encoded bodies

app.get('/health', ...)                              // health check endpoint

app.use('/api/users', usersRouter)
app.use('/api/hotels', hotelsRouter)
app.use('/api/bookings', bookingsRouter)
app.use('/api', locationRouter)                     // mounts /api/state and /api/city
```

### Pagination Utility (`utils/pagination.ts`)

This is a **shared helper** used by all 3 list endpoints to avoid duplication:

```typescript
getPaginationParams(req, defaultSort) → { page, limit, skip, sortField, sortOrder }
```

- `page` = max(1, parseInt from query) — prevents negative pages
- `limit` = min(100, max(1, parseInt)) — caps at 100, prevents abuse
- `skip` = (page - 1) * limit — MongoDB's offset mechanism
- `sortOrder` returns `1 | -1` (MongoDB sort direction values)

```typescript
buildPaginatedResponse(data, total, page, limit) → { data, pagination: { total, page, limit, totalPages } }
```

Returns a **consistent envelope** shape across all endpoints.

---

### `GET /api/users/getUserList`

```
Query params: search, page, limit, sortField, sortOrder
```

1. `getPaginationParams(req, 'createdAt')` — extracts pagination
2. If `search` provided: builds regex `{ $or: [{ name: /x/i }, { email: /x/i }, { phone: /x/i }] }`
3. `Promise.all([User.find(filter).sort().skip().limit(), User.countDocuments(filter)])` — parallel queries
4. Returns `buildPaginatedResponse(...)`

**Why `$or` for search?** — Single search box that searches across name, email, and phone simultaneously.

---

### `GET /api/hotels/getHotelList`

```
Query params: search, stateId, cityId, rating, isActive, page, limit, sortField, sortOrder
```

Key implementation detail — **ObjectId validation before casting**:
```typescript
if (stateId && Types.ObjectId.isValid(String(stateId))) {
  filter.stateId = new Types.ObjectId(String(stateId));
}
```
Without `isValid()` check, passing a non-ObjectId string would throw a Mongoose `CastError` → unhandled 500. With the check, invalid values are silently ignored (no filter applied).

**Populate chain:**
```typescript
Hotel.find(filter)
  .populate('cityId', 'name')    // replaces cityId ObjectId with { _id, name }
  .populate('stateId', 'name')   // replaces stateId ObjectId with { _id, name }
  .sort({ [sortField]: sortOrder })
  .skip(skip)
  .limit(limit)
  .lean()                        // returns plain JS objects, not Mongoose Documents → faster
```

`.lean()` returns raw JSON objects (no Mongoose getters/setters/methods). **~2x faster** than full document objects for read-only endpoints.

---

### `GET /api/bookings/getBookings`

**Two modes controlled by `download` flag:**

```typescript
const isDownload = download === 'true';

if (isDownload) {
  // Return ALL records without pagination — for Excel export
  const allData = await Booking.find(filter)
    .populate('userId', 'name email phone')
    .populate('hotelId', 'name city state')
    .sort({ checkInDate: -1 })
    .lean();
  return res.json({ data: allData });
}

// Normal paginated mode
const [data, total] = await Promise.all([...]);
return res.json(buildPaginatedResponse(data, total, page, limit));
```

**Date range filter implementation:**
```typescript
if (checkInFrom || checkInTo) {
  const dateFilter: Record<string, Date> = {};
  if (checkInFrom) dateFilter.$gte = new Date(String(checkInFrom));
  if (checkInTo) dateFilter.$lte = new Date(String(checkInTo));
  filter.checkInDate = dateFilter;
}
```
MongoDB's `$gte`/`$lte` operators on Date fields — supports partial range (only from, or only to).

---

### `POST /api/bookings/createBooking` — Full Flow

This is the most complex endpoint. Here's every step:

#### Step 1: express-validator middleware
```typescript
body('userId').notEmpty().isMongoId()
body('hotelId').notEmpty().isMongoId()
body('checkInDate').notEmpty().isISO8601()
body('guestCount').notEmpty().isInt({ min: 1 })
body('requirements').optional().isString()
```
Runs **before** the handler. If any fail → `400` with structured error array. Prevents bad data from even reaching DB queries.

#### Step 2: Parallel existence check
```typescript
const [user, hotel] = await Promise.all([
  User.findById(userId),
  Hotel.findById(hotelId),
]);
if (!user) return res.status(404).json({ message: 'User not found' });
if (!hotel) return res.status(404).json({ message: 'Hotel not found' });
if (!hotel.isActive) return res.status(400).json({ message: 'Hotel is not active' });
```
Both DB lookups fire simultaneously — no wasted sequential await time.

#### Step 3: 9 PM rule
```typescript
const now = new Date();
const checkIn = new Date(checkInDate);

// Normalize to midnight to compare days
const checkInDay = new Date(checkIn);
checkInDay.setHours(0, 0, 0, 0);

const todayStart = new Date(now);
todayStart.setHours(0, 0, 0, 0);

const tomorrowStart = new Date(todayStart);
tomorrowStart.setDate(tomorrowStart.getDate() + 1);

const isNextDay = checkInDay.getTime() === tomorrowStart.getTime();
const currentHour = now.getHours();

if (isNextDay && currentHour >= 21) {
  return res.status(400).json({ message: 'Booking for the next day is not allowed after 9 PM' });
}
```
**Why normalize to midnight?** — If we compared raw timestamps, a checkInDate of `2025-12-26T10:00:00` wouldn't equal `tomorrowStart` of `2025-12-26T00:00:00`. Normalizing both to midnight makes day-level comparison reliable regardless of the time portion in the input.

#### Step 4: Past date check
```typescript
if (checkInDay < todayStart) {
  return res.status(400).json({ message: 'Check-in date cannot be in the past' });
}
```
Compares normalized day timestamps — clean and timezone-safe.

#### Step 5: Duplicate booking check
```typescript
const existingBooking = await Booking.findOne({
  userId: new Types.ObjectId(userId),
  hotelId: new Types.ObjectId(hotelId),
  checkInDate: {
    $gte: checkInDay,                                          // start of that day
    $lt: new Date(checkInDay.getTime() + 24 * 60 * 60 * 1000) // start of next day
  },
  status: { $ne: BookingStatus.CANCELLED },  // cancelled bookings don't block re-booking
});
if (existingBooking) return res.status(409).json({ message: 'Duplicate booking...' });
```
**Why `409 Conflict`?** — Semantically correct HTTP status for a duplicate resource conflict, different from `400 Bad Request`.

**Why exclude `CANCELLED`?** — If a user cancelled a booking, they should be allowed to re-book the same hotel on the same day.

**Why a 24-hour window instead of exact day?** — The `checkInDate` might be stored with any time component. Using `$gte dayStart` and `$lt nextDayStart` catches any booking on that calendar day regardless of time stored.

#### Step 6: Create and populate
```typescript
const booking = await Booking.create({
  userId: new Types.ObjectId(userId),
  hotelId: new Types.ObjectId(hotelId),
  checkInDate: checkIn,
  numberOfGuests: guestCount,
  specialRequests: requirements,
  status: BookingStatus.CONFIRMED,   // 0 — always CONFIRMED on creation
  bookingDate: new Date(),
});

const populated = await booking.populate([
  { path: 'userId', select: 'name email phone' },
  { path: 'hotelId', select: 'name city state' },
]);

return res.status(201).json({ data: populated });
```

---

### `POST /api/bookings/:bookingId/cancel`

```typescript
if (!Types.ObjectId.isValid(bookingId)) return res.status(400)  // invalid ID format
const booking = await Booking.findById(bookingId);
if (!booking) return res.status(404)
if (booking.status === CANCELLED) return res.status(400)       // already cancelled
if (booking.status === COMPLETED) return res.status(400)       // can't cancel completed
booking.status = BookingStatus.CANCELLED;
await booking.save();
return res.json({ message: 'Booking cancelled successfully', data: booking });
```

Uses `booking.save()` (not `findByIdAndUpdate`) so Mongoose middleware (if any were added later) would still fire.

---

### `GET /api/state` and `GET /api/city`

```typescript
// All states, alphabetical
State.find().sort({ name: 1 }).lean()

// Cities, optionally filtered by stateId
const filter = stateId && Types.ObjectId.isValid(stateId)
  ? { stateId: new Types.ObjectId(stateId) }
  : {};
City.find(filter).sort({ name: 1 }).lean()
```

These are **lookup endpoints** — no pagination needed, data sets are small. Used exclusively to populate filter dropdowns in the frontend.

---

## 5. Frontend Deep Dive

### Routing Structure (`App.tsx`)

```typescript
<BrowserRouter>
  <Routes>
    <Route path="/" element={<Layout />}>          // Layout is the shell (sidebar + outlet)
      <Route index element={<Navigate to="/users" replace />} />  // / redirects to /users
      <Route path="users" element={<UsersPage />} />
      <Route path="hotels" element={<HotelsPage />} />
      <Route path="bookings" element={<BookingsPage />} />
    </Route>
  </Routes>
</BrowserRouter>
```

**Nested routes**: `<Layout />` renders `<Outlet />` where child page content is injected. The sidebar and header never re-mount on navigation — only the page content swaps.

### Axios Client (`api/axios.ts`)

```typescript
const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
});
```

Single Axios instance with `baseURL` from environment variable. All API modules import this. If the base URL changes (e.g., for deployment), only `.env` needs updating.

### API Layer (`api/*.ts`)

Each file exports typed functions + TypeScript interfaces:

```typescript
// api/bookings.ts
export interface Booking {
  _id: string;
  userId: User | string;     // string when not populated, User object when populated
  hotelId: Hotel | string;
  checkInDate: string;
  numberOfGuests: number;
  status: 0 | 1 | 2;
  bookingDate: string;
  specialRequests?: string;
}

export const getBookings = async (params: BookingListParams): Promise<...> => {
  const res = await apiClient.get('/bookings/getBookings', { params });
  return res.data;
};
```

`userId: User | string` — a union type because the field is an ObjectId string when not populated, but becomes a full `User` object after `.populate()`. TypeScript forces you to check `typeof userId === 'object'` before accessing `.name`.

---

### `ReusableTable` Component

**Generic** — `<T extends object>` allows it to work with any data type:

```typescript
interface ColumnConfig<T> {
  field: string;
  header: string;
  sortable?: boolean;
  body?: (rowData: T) => React.ReactNode;  // custom cell renderer
  style?: React.CSSProperties;
}
```

**`lazy` mode** on PrimeReact DataTable:
- Without `lazy`: DataTable sorts/filters its local `value` array client-side
- With `lazy`: DataTable is told "the data is managed externally" — it fires `onSort`/`onPage` events and trusts the parent to re-fetch

```typescript
const handleSort = (e: DataTableSortEvent) => {
  if (onSort && e.sortField) {
    onSort(String(e.sortField), e.sortOrder === 1 ? 'asc' : 'desc');
  }
};
```

**Why `removableSort` was removed:** PrimeReact's `removableSort` adds a 3rd sort state (unsorted, `sortOrder=null`). In lazy mode, `null` was propagated to the parent sort handler which then broke the API call. Without `removableSort`, sort cycles cleanly: `asc → desc → asc`.

---

### `ReusableFilter` Component

**`string | number` value type** — the core fix for dropdown display:

```typescript
const [values, setValues] = useState<Record<string, string | number>>(initialValues);
```

When a user selects "4 Stars" from a Rating dropdown:
- Option value is `4` (number)
- We store `4` as-is in state
- PrimeReact `Dropdown` receives `value={4}` and `options=[{label:'4 Stars', value:4}]`
- It matches exactly → selected option shows in the input

If we had cast to `String(4)` → stored `"4"` → `Dropdown` value `"4"` vs option value `4` → **no match** → empty input.

On `handleApply`:
```typescript
Object.entries(values)
  .filter(([, v]) => v !== '' && v !== undefined && v !== null)
  .map(([k, v]) => [k, String(v)])   // convert to string ONLY at this point for API params
```

**`extraActions` prop** — allows parent to inject arbitrary JSX (Download button, New Booking button) alongside filter controls without the filter component knowing about them. Clean separation of concerns.

---

### `UsersPage` — Simplest Page

State: `users`, `loading`, `totalRecords`, `page`, `limit`, `sortField`, `sortOrder`, `filters`

Data flow:
```
[filters/page/sort change] → fetchUsers (useCallback) → getUserList(params) → setUsers + setTotalRecords
```

`useCallback` with dependencies `[filters, page, limit, sortField, sortOrder]` — function is recreated only when dependencies change. The `useEffect(() => void fetchUsers(), [fetchUsers])` triggers a re-fetch whenever `fetchUsers` identity changes (i.e., when any dependency changes).

---

### `HotelsPage` — Cascading Filter

Two extra state values: `states`, `cities`, `selectedStateId`

```typescript
// Load all states on mount
useEffect(() => {
  void getStates().then(setStates);
  void getCities().then(setCities);    // load all cities initially too
}, []);

// When selectedStateId changes, reload cities for that state
useEffect(() => {
  if (selectedStateId) {
    void getCities(selectedStateId).then(setCities);
  } else {
    void getCities().then(setCities);  // no state selected → show all cities
  }
}, [selectedStateId]);
```

`handleApply` extracts `stateId` from applied filter values and updates `selectedStateId`:
```typescript
const handleApply = (vals: Record<string, string>) => {
  setSelectedStateId(vals.stateId ?? '');  // triggers city reload
  setFilters(vals);
  setPage(1);
};
```

**Displaying city/state names** from populated ObjectId:
```typescript
const getCityName = (hotel: Hotel) => {
  if (typeof hotel.cityId === 'object' && hotel.cityId?.name) return hotel.cityId.name;
  return '';
};
```
`typeof === 'object'` distinguishes the populated case from a raw string ObjectId.

---

### `BookingsPage` — Most Complex Page

**State inventory:**
```typescript
bookings, loading, totalRecords         // table data
page, limit, sortField, sortOrder       // pagination/sort
filters                                 // active filter values
userOptions, hotelOptions               // dropdown options for filter
viewBooking                             // booking shown in detail dialog (null = hidden)
showCreate, createForm, createErrors    // create booking dialog state
creating                                // loading state for submit button
```

**Create Booking form validation (client-side):**
```typescript
const validateForm = (): boolean => {
  const errs: Partial<Record<keyof CreateForm, string>> = {};
  if (!createForm.userId) errs.userId = 'User is required';
  if (!createForm.hotelId) errs.hotelId = 'Hotel is required';
  if (!createForm.checkInDate) errs.checkInDate = 'Check-in date is required';
  if (!createForm.guestCount || createForm.guestCount < 1) errs.guestCount = 'At least 1 guest required';
  setCreateErrors(errs);
  return Object.keys(errs).length === 0;
};
```

**Handling server errors from createBooking:**
```typescript
} catch (err: unknown) {
  const msg =
    (err as { response?: { data?: { message?: string } } })?.response?.data?.message
    ?? 'Failed to create booking';
  toast.current?.show({ severity: 'error', summary: 'Error', detail: msg });
}
```
Axios wraps HTTP errors in `err.response.data`. The server returns `{ message: '...' }` in error bodies. This extracts it and shows it in the toast — so "Booking for the next day is not allowed after 9 PM" appears directly to the user.

**Excel export flow:**
```typescript
const res = await getBookings({ ...filters, download: true });  // all filtered records
const workbook = new ExcelJS.Workbook();
const sheet = workbook.addWorksheet('Bookings');
sheet.columns = [...];                    // define columns with keys and widths
sheet.getRow(1).font = { bold: true };    // bold headers
data.forEach(b => sheet.addRow({...}));   // populate rows

const buffer = await workbook.xlsx.writeBuffer();  // generate .xlsx binary in memory
const blob = new Blob([buffer], { type: '...xlsx' });
saveAs(blob, `bookings_YYYY-MM-DD.xlsx`);          // triggers browser download
```

No server involvement in Excel generation — entirely client-side using ExcelJS's browser build.

---

## 6. End-to-End Request Flows

### Flow 1: User loads Hotels page and selects a State filter

```
1. HotelsPage mounts
   → useEffect[]: getStates() → GET /api/state → [{ _id, name }, ...]
   → useEffect[]: getCities() → GET /api/city → all cities
   → fetchHotels() → GET /api/hotels/getHotelList?page=1&limit=10&sortField=createdAt&sortOrder=desc
   → MongoDB: Hotel.find({}).populate('cityId','name').populate('stateId','name').sort().skip(0).limit(10).lean()
   → Response: { data: [...20 hotels...], pagination: { total: 20, page: 1, ... } }
   → setHotels(data), setTotalRecords(20)
   → DataTable renders 10 rows

2. User opens State dropdown → selects "Tamil Nadu"
   → ReusableFilter: handleChange('stateId', '69736c77...')
   → values.stateId = '69736c77...' in local state

3. User clicks "Apply Filters"
   → ReusableFilter: handleApply() → onApply({ stateId: '69736c77...' })
   → HotelsPage: handleApply({ stateId: '69736c77...' })
      → setSelectedStateId('69736c77...')  ← triggers city reload
      → setFilters({ stateId: '69736c77...' })
      → setPage(1)

4. useEffect[selectedStateId] fires
   → getCities('69736c77...') → GET /api/city?stateId=69736c77...
   → MongoDB: City.find({ stateId: ObjectId('69736c77...') }).sort({name:1})
   → Response: [{ _id, name: 'Chennai' }]
   → setCities([{ _id, name: 'Chennai' }])
   → City dropdown now shows only Chennai

5. fetchHotels useCallback dependency [filters] changed → re-runs
   → GET /api/hotels/getHotelList?stateId=69736c77...&page=1&limit=10&...
   → MongoDB: Hotel.find({ stateId: ObjectId('69736c77...') }).populate(...)
   → Response: 8 hotels in Tamil Nadu
   → Table re-renders with filtered results
```

---

### Flow 2: User creates a new booking

```
1. User clicks "New Booking" button
   → setShowCreate(true) → Dialog renders

2. User selects User, Hotel, Check-in Date (05/06/2025), Guest Count (2)
   → Each field updates createForm state via setCreateForm updater

3. User clicks "Create Booking"
   → handleCreate() called
   → validateForm() — all fields present → returns true

4. setCreating(true) — button shows spinner

5. createBooking({
     userId: '...',
     hotelId: '...',
     checkInDate: '2025-06-05T00:00:00.000Z',   ← Date.toISOString()
     guestCount: 2,
     requirements: ''
   })
   → POST /api/bookings/createBooking

6. Backend receives request:
   a. express-validator runs → all valid
   b. Promise.all → user found, hotel found, hotel.isActive = true
   c. Normalize checkInDate to midnight: 2025-06-05T00:00:00.000Z
   d. todayStart = 2025-06-05T00:00:00.000Z (let's say today is June 5)
   e. tomorrowStart = 2025-06-06T00:00:00.000Z
   f. isNextDay = false (checkInDay == todayStart, not tomorrowStart)
   g. Past check: checkInDay >= todayStart ✓
   h. Duplicate check: Booking.findOne({ userId, hotelId, checkInDate range, status != CANCELLED }) → null ✓
   i. Booking.create({ ..., status: 0 }) → new booking document
   j. booking.populate([...]) → userId and hotelId resolved
   k. return 201 { data: populated booking }

7. Frontend receives 201
   → toast: "Booking created successfully"
   → setShowCreate(false), setCreateForm(emptyForm()), setCreateErrors({})
   → fetchBookings() → table refreshes with new booking

8. If server returns 409:
   → catch block extracts err.response.data.message
   → toast: "Duplicate booking: You already have a booking..."
   → Dialog stays open for user to fix
```

---

### Flow 3: User sorts table by Check-in Date

```
1. User clicks "Check-in Date" column header (currently desc)
2. DataTable fires onSort({ sortField: 'checkInDate', sortOrder: 1 })  ← 1 = asc
3. ReusableTable.handleSort → onSort('checkInDate', 'asc')
4. BookingsPage: setSortField('checkInDate'), setSortOrder('asc'), setPage(1)
5. fetchBookings useCallback — [sortField, sortOrder, page] changed → recreated
6. useEffect[fetchBookings] fires → getBookings({ ..., sortField: 'checkInDate', sortOrder: 'asc' })
7. GET /api/bookings/getBookings?...&sortField=checkInDate&sortOrder=asc
8. Backend: getPaginationParams → sortOrder = 1 (asc)
   Booking.find(filter).sort({ checkInDate: 1 }).skip(0).limit(10)
9. Response with ascending dates → table re-renders
```

---

### Flow 4: Download filtered bookings to Excel

```
1. User applies filter: status = Confirmed (0)
2. User clicks "Download"
3. handleDownload():
   → getBookings({ status: '0', download: true })
   → GET /api/bookings/getBookings?status=0&download=true
   → Backend: isDownload = true → returns all confirmed bookings (no pagination)
   → Response: { data: [...all confirmed bookings...] }

4. ExcelJS:
   → new ExcelJS.Workbook()
   → addWorksheet('Bookings')
   → define 10 columns with keys/widths
   → getRow(1).font = { bold: true } — bold header row
   → forEach booking → addRow({ guestName, email, hotelName, city, state, ... })
      For city/state: check if hotel.cityId is object (populated) → extract .name
   → workbook.xlsx.writeBuffer() — generates .xlsx binary Buffer

5. file-saver:
   → new Blob([buffer], { type: 'application/vnd...xlsx' })
   → saveAs(blob, 'bookings_2025-06-05.xlsx')
   → Browser shows download dialog / auto-downloads
```

---

## 7. Business Rules — Implementation Detail

### Rule 1: No booking after 9 PM for next day

**Why this rule exists:** Hotels need time to prepare for next-day arrivals. After 9 PM it's too late to process a next-day booking.

**Implementation:**
```
checkInDate = tomorrow midnight (Day+1 00:00:00)
now = current time (e.g., 21:30)

normalize checkInDate → checkInDay = Day+1 00:00:00
normalize today → todayStart = Day 00:00:00
tomorrowStart = Day+1 00:00:00

isNextDay = (checkInDay == tomorrowStart) → true
currentHour = 21

if (isNextDay && currentHour >= 21) → BLOCK
```

**Edge cases handled:**
- Booking for today: `checkInDay == todayStart`, `isNextDay = false` → allowed at any hour
- Booking for day after tomorrow: `checkInDay != tomorrowStart`, `isNextDay = false` → allowed
- Frontend adds `minDate={new Date()}` on Calendar to block past dates as UX, but the real check is server-side

### Rule 2: No duplicate booking (same user + hotel + day)

**Window:** `$gte dayStart` and `$lt dayStart + 86400000ms`

This 24-hour window catches any checkInDate stored with any time component on that calendar day.

**Exclusion:** `status: { $ne: 1 }` (not CANCELLED) — user can re-book after cancelling.

**HTTP 409 Conflict** — not 400. The request is valid in format, but conflicts with existing state.

### Rule 3: No past date bookings

```
checkInDay < todayStart → BLOCK
```

Frontend Calendar has `minDate={new Date()}` so past dates are greyed out. But the server checks too — client-side validation is never trusted alone.

---

## 8. Testing Strategy

### Setup (`__tests__/setup.ts`)
```typescript
// Uses mongodb-memory-server
beforeAll → start in-memory MongoDB, connect Mongoose
afterAll → stop in-memory MongoDB, disconnect Mongoose
afterEach → drop all collections (clean slate for each test)
```

### What is `mongodb-memory-server`?
It downloads and runs a real `mongod` binary in-memory. No mocking of Mongoose — actual queries run against a real (temporary) MongoDB instance. **Tests are reliable** because they test the actual DB interaction.

### Test Coverage (`30 tests total`)

**`hotels.test.ts` — 10 tests:**
- Returns paginated hotel list
- Pagination (page 2 has correct offset)
- Filter by `stateId` ObjectId
- Filter by `cityId` ObjectId  
- Filter by `rating`
- Filter by `isActive: true`
- Filter by `isActive: false`
- Search by name (partial, case-insensitive)
- Default sort is descending
- Sorting by `name` ascending

**`bookings.test.ts` — 14 tests:**
- Fetch bookings with populated user/hotel
- Filter by `userId`
- Create booking — success (201)
- Create booking — inactive hotel (400)
- Create booking — past date (400)
- Create booking — duplicate same day (409)
- Create booking — after 9 PM for next day (400)
- Create booking — different hotel same day allowed (201)
- Create booking — same hotel different day allowed (201)
- Create booking — cancelled booking same slot re-book allowed (201)
- Cancel booking — success (200)
- Cancel booking — already cancelled (400)
- Cancel booking — completed booking (400)
- Cancel booking — invalid ID format (400)

**`users.test.ts` — 6 tests:**
- Returns paginated user list
- Pagination
- Search by name
- Search by email
- Search by phone
- Search no results

### Running Tests
```bash
cd backend
npm test                  # run all
npm run test:coverage     # with Istanbul coverage report
```

Tests run fully offline — no Docker/MongoDB needed.

---

## 9. Key Design Decisions & Trade-offs

### 1. `Promise.all` for parallel DB queries

**Used in:** hotels list, bookings list, createBooking user+hotel lookup

```typescript
// Sequential (bad) — 40ms + 40ms = 80ms total
const user = await User.findById(userId);     // 40ms
const hotel = await Hotel.findById(hotelId);  // 40ms

// Parallel (good) — max(40ms, 40ms) = 40ms total
const [user, hotel] = await Promise.all([
  User.findById(userId),
  Hotel.findById(hotelId),
]);
```

Two independent queries that don't depend on each other's result should always be parallel.

### 2. `.lean()` on read queries

Mongoose Documents carry methods, virtual fields, and change tracking overhead. For list endpoints where we only read data and return JSON, `.lean()` returns plain JavaScript objects — **roughly 2x faster** and lower memory.

Not used on `booking.save()` path — we need the Mongoose Document to call `.save()` on it.

### 3. Number enum for booking status instead of string

```typescript
// Approach used
status: 0 | 1 | 2   // compact, fast comparison, no typo risk

// Alternative
status: 'CONFIRMED' | 'CANCELLED' | 'COMPLETED'  // more readable but string comparison
```

Numbers are compared with `===` cleanly. MongoDB stores them as integers (1 byte vs 9+ bytes for a string). The frontend handles the label mapping via `BookingStatusLabel[status]`.

### 4. Shared pagination utility

Without it, every route would have identical `page`/`limit`/`skip`/`sort` parsing logic. The utility ensures:
- Consistent query param names across all endpoints
- Single place to update (e.g., change max limit from 100 to 50)
- Tested implicitly through all route tests

### 5. `useCallback` + `useEffect` for data fetching

```typescript
const fetchBookings = useCallback(async () => {
  // fetch logic
}, [filters, page, limit, sortField, sortOrder]);  // dependencies

useEffect(() => {
  void fetchBookings();
}, [fetchBookings]);  // re-runs when fetchBookings identity changes
```

This pattern avoids infinite loops while ensuring re-fetch happens on any dependency change. `useCallback` memoises the function — `useEffect` watches for its identity change (which only happens when deps change).

### 6. Generic `ReusableTable` and `ReusableFilter`

Both are fully generic — they have no knowledge of `User`, `Hotel`, or `Booking` types. The `ColumnConfig<T>` generic ensures `body` renderers receive the correct typed row data. This means adding a new page only requires creating a new page component — the table and filter infrastructure is already there.

---

## 10. Common Interview Q&A

**Q: Walk me through what happens when I open the Bookings page.**

> React Router matches `/bookings` → renders `BookingsPage` inside `Layout`. Two `useEffect`s fire on mount: one fetches user and hotel options for filter dropdowns (limit 200 each), another triggers `fetchBookings`. `fetchBookings` calls `getBookings({ page:1, limit:10, sortField:'checkInDate', sortOrder:'desc' })` → `GET /api/bookings/getBookings?...`. Express parses query params, runs `getPaginationParams`, builds an empty filter (no filters applied yet), calls `Booking.find({}).populate('userId','name email phone').populate('hotelId','name city state').sort({checkInDate:-1}).skip(0).limit(10).lean()` and parallel `countDocuments({})`. Returns `{ data: [...], pagination: { total:100, page:1, limit:10, totalPages:10 } }`. Frontend sets `bookings` and `totalRecords`, `ReusableTable` renders 10 rows with a paginator showing 100 total.

---

**Q: How does the 9 PM rule work?**

> Both the current time and the requested check-in date are normalized to midnight (start of day) using `setHours(0,0,0,0)`. This strips out the time component so we can compare calendar days reliably. We compute `tomorrowStart` by adding 1 day to today's midnight. If `checkInDay === tomorrowStart` (it's a next-day booking) AND `now.getHours() >= 21` (current hour is 9 PM or later), we return `400`. The normalization is critical — without it, a checkInDate with any non-zero time portion wouldn't equal `tomorrowStart` and the comparison would fail.

---

**Q: How does `.populate()` work and what does it cost?**

> Mongoose `.populate()` is a post-query application-level join. After retrieving the main documents, Mongoose identifies all unique ObjectId values in the populated field, runs a second query (`$in` operator) to the referenced collection, and replaces the ObjectId values with the matched documents. It's **not** a MongoDB server-side join (MongoDB `$lookup`). Cost: 1 extra DB query per `.populate()` call. In our case, `populate('userId')` and `populate('hotelId')` together add 2 queries, but both are efficient `_id` lookups with index access.

---

**Q: Why use TypeScript in both frontend and backend?**

> TypeScript provides compile-time type safety. In the backend, it prevents mistakes like accessing `hotel.city` (old field) instead of `hotel.cityId` — the compiler errors. In the frontend, the `Hotel` interface ensures `cityId` is accessed as an object with `.name` only after a type guard check. Shared interfaces between API layer and components eliminate a whole class of runtime bugs where the frontend assumed a different data shape than what the backend returned. The build fails loudly rather than breaking silently at runtime.

---

**Q: What would you improve if you had more time?**

> 1. **Authentication & Authorization** — JWT tokens, user sessions, role-based access (admin vs guest)
> 2. **Indexes on frequent query fields** — Compound index on `{ userId, hotelId, checkInDate }` for the duplicate booking query, index on `stateId` and `cityId` for hotel filtering
> 3. **Rate limiting** — express-rate-limit middleware on createBooking to prevent abuse
> 4. **Pagination on download** — stream large datasets instead of loading all in memory
> 5. **Error boundary in React** — catch render errors gracefully
> 6. **Environment-based API URL** — the frontend `.env` already supports this, just needs CI/CD wiring

---

**Q: What is `lazy` mode in PrimeReact DataTable?**

> Without `lazy`, DataTable manages sorting, filtering, and pagination itself on the client-side data array. With `lazy: true`, you tell DataTable "the data is externally managed — just fire events when the user interacts". So when a user clicks a column header, DataTable fires `onSort` with the new sort params, but doesn't touch the data. Our handler updates React state → `useCallback` dependency changes → `useEffect` re-runs → new API call with new sort params → fresh data. This is essential for server-side pagination where the full dataset isn't in memory.

---

**Q: Why is the duplicate check using a 24-hour window instead of exact date match?**

> The `checkInDate` stored in MongoDB is a full ISO timestamp — it includes a time component (e.g., `2025-06-05T10:30:00.000Z`). If we did an exact match on the date, `2025-06-05T10:30:00` wouldn't equal `2025-06-05T14:00:00` even though they're the same calendar day. By querying `$gte dayStart` and `$lt nextDayStart` (a 24-hour window), we catch any booking on that calendar day regardless of what time was stored.

---

**Q: How does cascading city dropdown work?**

> The Hotels page maintains a `selectedStateId` state. When the user applies a filter with a `stateId`, `handleApply` extracts it and calls `setSelectedStateId(vals.stateId)`. A `useEffect` watching `selectedStateId` fires and calls `getCities(stateId)` — `GET /api/city?stateId=<ObjectId>`. The backend filters `City.find({ stateId: ObjectId(stateId) })`. The returned cities replace the `cities` state, which feeds into the `filterConfig` for the City dropdown — so it now shows only cities belonging to the selected state. If state is cleared, `selectedStateId` becomes `''`, `getCities()` is called without a filter, and all cities are loaded back.

---

**Q: Why store `userId` and `hotelId` as ObjectId references in Booking instead of embedding the user/hotel data?**

> Embedding (denormalization) would duplicate user/hotel data in every booking document. If a hotel's name changes, you'd need to update every booking document — a costly bulk update and a consistency risk. With references, the booking stores only the ObjectId. `.populate()` always fetches the current user/hotel data at read time. The trade-off is the extra DB query for populate, but for this read pattern it's acceptable.

---

*Last updated: May 2026*
