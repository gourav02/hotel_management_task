import { useState, useCallback, useEffect, useRef } from 'react';
import { getBookings, createBooking, BookingStatus, BookingStatusLabel } from '../api/bookings';
import type { Booking } from '../api/bookings';
import { getUserList } from '../api/users';
import type { User } from '../api/users';
import { getHotelList } from '../api/hotels';
import type { Hotel } from '../api/hotels';
import ReusableTable from '../components/ReusableTable';
import type { ColumnConfig } from '../components/ReusableTable';
import ReusableFilter from '../components/ReusableFilter';
import type { FilterFieldConfig } from '../components/ReusableFilter';
import { Toast } from 'primereact/toast';
import { Button } from 'primereact/button';
import { Tag } from 'primereact/tag';
import { Dialog } from 'primereact/dialog';
import { Dropdown } from 'primereact/dropdown';
import { Calendar } from 'primereact/calendar';
import { InputNumber } from 'primereact/inputnumber';
import { InputTextarea } from 'primereact/inputtextarea';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';

const statusOptions = [
  { label: 'Confirmed', value: '0' },
  { label: 'Cancelled', value: '1' },
  { label: 'Completed', value: '2' },
];

const statusSeverity = (status: number): 'success' | 'warning' | 'danger' | 'info' => {
  if (status === BookingStatus.CONFIRMED) return 'success';
  if (status === BookingStatus.CANCELLED) return 'danger';
  if (status === BookingStatus.COMPLETED) return 'info';
  return 'warning';
};

const getGuestName = (booking: Booking): string => {
  const u = booking.userId as User;
  return u?.name ?? 'N/A';
};

const getHotelName = (booking: Booking): string => {
  const h = booking.hotelId as Hotel;
  return h?.name ?? 'N/A';
};

interface CreateForm {
  userId: string;
  hotelId: string;
  checkInDate: Date | null;
  guestCount: number | null;
  requirements: string;
}

const emptyForm = (): CreateForm => ({
  userId: '',
  hotelId: '',
  checkInDate: null,
  guestCount: null,
  requirements: '',
});

const BookingsPage = () => {
  const toast = useRef<Toast>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(false);
  const [totalRecords, setTotalRecords] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [sortField, setSortField] = useState('checkInDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [userOptions, setUserOptions] = useState<{ label: string; value: string }[]>([]);
  const [hotelOptions, setHotelOptions] = useState<{ label: string; value: string }[]>([]);
  const [viewBooking, setViewBooking] = useState<Booking | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState<CreateForm>(emptyForm());
  const [createErrors, setCreateErrors] = useState<Partial<Record<keyof CreateForm, string>>>({});
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    void getUserList({ limit: 200 }).then((res) =>
      setUserOptions(res.data.map((u) => ({ label: u.name, value: u._id })))
    );
    void getHotelList({ limit: 200 }).then((res) =>
      setHotelOptions(res.data.map((h) => ({ label: h.name, value: h._id })))
    );
  }, []);

  const filterConfig: FilterFieldConfig[] = [
    { key: 'userId', label: 'User', type: 'dropdown', options: userOptions, placeholder: 'Select User' },
    { key: 'hotelId', label: 'Hotel', type: 'dropdown', options: hotelOptions, placeholder: 'Select Hotel' },
    { key: 'status', label: 'Status', type: 'dropdown', options: statusOptions, placeholder: 'Select Status' },
    { key: 'checkInFrom', label: 'Check-in From', type: 'date' },
    { key: 'checkInTo', label: 'Check-in To', type: 'date' },
  ];

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getBookings({ ...filters, page, limit, sortField, sortOrder });
      if ('pagination' in res) {
        setBookings(res.data);
        setTotalRecords(res.pagination.total);
      }
    } catch {
      toast.current?.show({ severity: 'error', summary: 'Error', detail: 'Failed to fetch bookings' });
    } finally {
      setLoading(false);
    }
  }, [filters, page, limit, sortField, sortOrder]);

  useEffect(() => {
    void fetchBookings();
  }, [fetchBookings]);

  const validateForm = (): boolean => {
    const errs: Partial<Record<keyof CreateForm, string>> = {};
    if (!createForm.userId) errs.userId = 'User is required';
    if (!createForm.hotelId) errs.hotelId = 'Hotel is required';
    if (!createForm.checkInDate) errs.checkInDate = 'Check-in date is required';
    if (!createForm.guestCount || createForm.guestCount < 1) errs.guestCount = 'At least 1 guest required';
    setCreateErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleCreate = async () => {
    if (!validateForm()) return;
    setCreating(true);
    try {
      await createBooking({
        userId: createForm.userId,
        hotelId: createForm.hotelId,
        checkInDate: createForm.checkInDate!.toISOString(),
        guestCount: createForm.guestCount!,
        requirements: createForm.requirements,
      });
      toast.current?.show({ severity: 'success', summary: 'Success', detail: 'Booking created successfully' });
      setShowCreate(false);
      setCreateForm(emptyForm());
      setCreateErrors({});
      void fetchBookings();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        'Failed to create booking';
      toast.current?.show({ severity: 'error', summary: 'Error', detail: msg });
    } finally {
      setCreating(false);
    }
  };

  const handleDownload = async () => {
    try {
      const res = await getBookings({ ...filters, download: true });
      const data = res.data;
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('Bookings');
      sheet.columns = [
        { header: 'Guest Name', key: 'guestName', width: 25 },
        { header: 'Email', key: 'email', width: 30 },
        { header: 'Hotel Name', key: 'hotelName', width: 30 },
        { header: 'City', key: 'city', width: 20 },
        { header: 'State', key: 'state', width: 20 },
        { header: 'Check-in Date', key: 'checkInDate', width: 18 },
        { header: 'Guests', key: 'guests', width: 10 },
        { header: 'Status', key: 'status', width: 15 },
        { header: 'Special Requests', key: 'specialRequests', width: 30 },
        { header: 'Booking Date', key: 'bookingDate', width: 20 },
      ];
      sheet.getRow(1).font = { bold: true };
      data.forEach((b) => {
        const user = b.userId as User;
        const hotel = b.hotelId as Hotel;
        sheet.addRow({
          guestName: user?.name ?? '',
          email: user?.email ?? '',
          hotelName: hotel?.name ?? '',
          city: (typeof hotel?.cityId === 'object' && hotel?.cityId?.name) ? hotel.cityId.name : '',
          state: (typeof hotel?.stateId === 'object' && hotel?.stateId?.name) ? hotel.stateId.name : '',
          checkInDate: new Date(b.checkInDate).toLocaleDateString('en-IN'),
          guests: b.numberOfGuests,
          status: BookingStatusLabel[b.status] ?? b.status,
          specialRequests: b.specialRequests ?? '',
          bookingDate: new Date(b.bookingDate).toLocaleDateString('en-IN'),
        });
      });
      const buffer = await workbook.xlsx.writeBuffer();
      saveAs(
        new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
        `bookings_${new Date().toISOString().split('T')[0]}.xlsx`
      );
    } catch {
      toast.current?.show({ severity: 'error', summary: 'Error', detail: 'Failed to export bookings' });
    }
  };

  const columns: ColumnConfig<Booking>[] = [
    { field: 'userId.name', header: 'Guest Name', sortable: false, body: (row) => getGuestName(row) },
    { field: 'hotelId.name', header: 'Hotel Name', sortable: false, body: (row) => getHotelName(row) },
    {
      field: 'checkInDate',
      header: 'Check-in Date',
      sortable: true,
      body: (row) => new Date(row.checkInDate).toLocaleDateString('en-IN'),
    },
    {
      field: 'status',
      header: 'Status',
      sortable: true,
      body: (row) => (
        <Tag value={BookingStatusLabel[row.status] ?? 'Unknown'} severity={statusSeverity(row.status)} />
      ),
    },
    {
      field: 'actions',
      header: 'Actions',
      body: (row) => (
        <Button icon="pi pi-eye" size="small" text tooltip="View" onClick={() => setViewBooking(row)} />
      ),
    },
  ];

  const createDialogFooter = (
    <div className="flex justify-content-end gap-2">
      <Button label="Cancel" icon="pi pi-times" text onClick={() => { setShowCreate(false); setCreateForm(emptyForm()); setCreateErrors({}); }} />
      <Button label="Create Booking" icon="pi pi-check" loading={creating} onClick={() => void handleCreate()} />
    </div>
  );

  return (
    <div className="p-4">
      <Toast ref={toast} />

      <div className="flex align-items-center justify-content-between mb-4">
        <h2 className="m-0 text-2xl font-bold text-900">Bookings</h2>
        <Button label="New Booking" icon="pi pi-plus" onClick={() => setShowCreate(true)} />
      </div>

      <ReusableFilter
        config={filterConfig}
        onApply={(vals) => { setFilters(vals); setPage(1); }}
        onClear={() => { setFilters({}); setPage(1); }}
        extraActions={
          <Button label="Download" icon="pi pi-download" className="p-button-sm p-button-success" onClick={() => void handleDownload()} />
        }
      />

      <div className="surface-card border-round shadow-1 p-3">
        <ReusableTable
          data={bookings}
          columns={columns}
          loading={loading}
          totalRecords={totalRecords}
          page={page}
          limit={limit}
          onPageChange={(p, l) => { setPage(p); setLimit(l); }}
          onSort={(f, o) => { setSortField(f); setSortOrder(o); setPage(1); }}
          sortField={sortField}
          sortOrder={sortOrder}
          emptyMessage="No bookings found."
        />
      </div>

      {/* View Booking Details */}
      <Dialog header="Booking Details" visible={viewBooking !== null} style={{ width: '480px' }} onHide={() => setViewBooking(null)} draggable={false}>
        {viewBooking && (
          <div className="flex flex-column gap-3">
            <div className="flex justify-content-between">
              <span className="font-semibold text-600">Guest Name</span>
              <span>{getGuestName(viewBooking)}</span>
            </div>
            <div className="flex justify-content-between">
              <span className="font-semibold text-600">Hotel</span>
              <span>{getHotelName(viewBooking)}</span>
            </div>
            <div className="flex justify-content-between">
              <span className="font-semibold text-600">Check-in Date</span>
              <span>{new Date(viewBooking.checkInDate).toLocaleDateString('en-IN')}</span>
            </div>
            <div className="flex justify-content-between">
              <span className="font-semibold text-600">Number of Guests</span>
              <span>{viewBooking.numberOfGuests}</span>
            </div>
            <div className="flex justify-content-between">
              <span className="font-semibold text-600">Status</span>
              <Tag value={BookingStatusLabel[viewBooking.status] ?? 'Unknown'} severity={statusSeverity(viewBooking.status)} />
            </div>
            <div className="flex justify-content-between">
              <span className="font-semibold text-600">Booking Date</span>
              <span>{new Date(viewBooking.bookingDate).toLocaleDateString('en-IN')}</span>
            </div>
            {viewBooking.specialRequests && (
              <div className="flex justify-content-between">
                <span className="font-semibold text-600">Special Requests</span>
                <span className="text-right" style={{ maxWidth: '60%' }}>{viewBooking.specialRequests}</span>
              </div>
            )}
          </div>
        )}
      </Dialog>

      {/* Create Booking Dialog */}
      <Dialog
        header="New Booking"
        visible={showCreate}
        style={{ width: '520px' }}
        onHide={() => { setShowCreate(false); setCreateForm(emptyForm()); setCreateErrors({}); }}
        draggable={false}
        footer={createDialogFooter}
      >
        <div className="flex flex-column gap-4 pt-2">
          <div className="flex flex-column gap-1">
            <label className="font-semibold text-600">User <span className="text-red-500">*</span></label>
            <Dropdown
              value={createForm.userId}
              options={userOptions}
              onChange={(e) => setCreateForm((f) => ({ ...f, userId: e.value as string }))}
              placeholder="Select User"
              filter
              className={createErrors.userId ? 'p-invalid' : ''}
            />
            {createErrors.userId && <small className="p-error">{createErrors.userId}</small>}
          </div>

          <div className="flex flex-column gap-1">
            <label className="font-semibold text-600">Hotel <span className="text-red-500">*</span></label>
            <Dropdown
              value={createForm.hotelId}
              options={hotelOptions}
              onChange={(e) => setCreateForm((f) => ({ ...f, hotelId: e.value as string }))}
              placeholder="Select Hotel"
              filter
              className={createErrors.hotelId ? 'p-invalid' : ''}
            />
            {createErrors.hotelId && <small className="p-error">{createErrors.hotelId}</small>}
          </div>

          <div className="flex flex-column gap-1">
            <label className="font-semibold text-600">Check-in Date <span className="text-red-500">*</span></label>
            <Calendar
              value={createForm.checkInDate}
              onChange={(e) => setCreateForm((f) => ({ ...f, checkInDate: e.value ?? null }))}
              placeholder="Select date"
              dateFormat="dd/mm/yy"
              showIcon
              minDate={new Date()}
              className={createErrors.checkInDate ? 'p-invalid' : ''}
            />
            {createErrors.checkInDate && <small className="p-error">{createErrors.checkInDate}</small>}
          </div>

          <div className="flex flex-column gap-1">
            <label className="font-semibold text-600">Guest Count <span className="text-red-500">*</span></label>
            <InputNumber
              value={createForm.guestCount}
              onValueChange={(e) => setCreateForm((f) => ({ ...f, guestCount: e.value ?? null }))}
              placeholder="Number of guests"
              min={1}
              className={createErrors.guestCount ? 'p-invalid' : ''}
            />
            {createErrors.guestCount && <small className="p-error">{createErrors.guestCount}</small>}
          </div>

          <div className="flex flex-column gap-1">
            <label className="font-semibold text-600">Special Requirements</label>
            <InputTextarea
              value={createForm.requirements}
              onChange={(e) => setCreateForm((f) => ({ ...f, requirements: e.target.value }))}
              placeholder="Any special requests (optional)"
              rows={3}
              autoResize
            />
          </div>
        </div>
      </Dialog>
    </div>
  );
};

export default BookingsPage;
