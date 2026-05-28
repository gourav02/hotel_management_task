import { useState, useCallback, useEffect, useRef } from 'react';
import { getHotelList } from '../api/hotels';
import type { Hotel } from '../api/hotels';
import { getStates, getCities } from '../api/location';
import type { StateItem, CityItem } from '../api/location';
import ReusableTable from '../components/ReusableTable';
import type { ColumnConfig } from '../components/ReusableTable';
import ReusableFilter from '../components/ReusableFilter';
import type { FilterFieldConfig } from '../components/ReusableFilter';
import { Toast } from 'primereact/toast';
import { Tag } from 'primereact/tag';

const ratingOptions = [1, 2, 3, 4, 5].map((r) => ({ label: `${r} Star${r > 1 ? 's' : ''}`, value: r }));
const statusOptions = [
  { label: 'Active', value: 'true' },
  { label: 'Inactive', value: 'false' },
];

const getCityName = (hotel: Hotel) => {
  if (typeof hotel.cityId === 'object' && hotel.cityId?.name) return hotel.cityId.name;
  return '';
};

const getStateName = (hotel: Hotel) => {
  if (typeof hotel.stateId === 'object' && hotel.stateId?.name) return hotel.stateId.name;
  return '';
};

const columns: ColumnConfig<Hotel>[] = [
  { field: 'name', header: 'Hotel Name', sortable: true },
  { field: 'location', header: 'Location' },
  {
    field: 'cityId',
    header: 'City',
    body: (row: Hotel) => getCityName(row),
  },
  {
    field: 'stateId',
    header: 'State',
    body: (row: Hotel) => getStateName(row),
  },
  {
    field: 'rating',
    header: 'Rating',
    sortable: true,
    body: (row: Hotel) => `${'★'.repeat(row.rating)}${'☆'.repeat(5 - row.rating)}`,
  },
  {
    field: 'isActive',
    header: 'Status',
    sortable: true,
    body: (row: Hotel) => (
      <Tag
        value={row.isActive ? 'Active' : 'Inactive'}
        severity={row.isActive ? 'success' : 'danger'}
      />
    ),
  },
];

const HotelsPage = () => {
  const toast = useRef<Toast>(null);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [loading, setLoading] = useState(false);
  const [totalRecords, setTotalRecords] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [sortField, setSortField] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [states, setStates] = useState<StateItem[]>([]);
  const [cities, setCities] = useState<CityItem[]>([]);
  const [selectedStateId, setSelectedStateId] = useState('');

  useEffect(() => {
    void getStates().then(setStates);
    void getCities().then(setCities);
  }, []);

  useEffect(() => {
    if (selectedStateId) {
      void getCities(selectedStateId).then(setCities);
    } else {
      void getCities().then(setCities);
    }
  }, [selectedStateId]);

  const filterConfig: FilterFieldConfig[] = [
    { key: 'search', label: 'Search', type: 'text', placeholder: 'Search hotel name' },
    {
      key: 'stateId',
      label: 'State',
      type: 'dropdown',
      options: states.map((s) => ({ label: s.name, value: s._id })),
      placeholder: 'Select State',
    },
    {
      key: 'cityId',
      label: 'City',
      type: 'dropdown',
      options: cities.map((c) => ({ label: c.name, value: c._id })),
      placeholder: 'Select City',
    },
    { key: 'rating', label: 'Rating', type: 'dropdown', options: ratingOptions, placeholder: 'Select Rating' },
    { key: 'isActive', label: 'Status', type: 'dropdown', options: statusOptions, placeholder: 'Select Status' },
  ];

  const fetchHotels = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getHotelList({ ...filters, page, limit, sortField, sortOrder });
      setHotels(res.data);
      setTotalRecords(res.pagination.total);
    } catch {
      toast.current?.show({ severity: 'error', summary: 'Error', detail: 'Failed to fetch hotels' });
    } finally {
      setLoading(false);
    }
  }, [filters, page, limit, sortField, sortOrder]);

  useEffect(() => {
    void fetchHotels();
  }, [fetchHotels]);

  const handleApply = (vals: Record<string, string>) => {
    setSelectedStateId(vals.stateId ?? '');
    setFilters(vals);
    setPage(1);
  };

  const handleClear = () => {
    setSelectedStateId('');
    setFilters({});
    setPage(1);
  };

  return (
    <div className="p-4">
      <Toast ref={toast} />
      <div className="flex align-items-center mb-4">
        <h2 className="m-0 text-2xl font-bold text-900">Hotels</h2>
      </div>

      <ReusableFilter config={filterConfig} onApply={handleApply} onClear={handleClear} />

      <div className="surface-card border-round shadow-1 p-3">
        <ReusableTable
          data={hotels}
          columns={columns}
          loading={loading}
          totalRecords={totalRecords}
          page={page}
          limit={limit}
          onPageChange={(p, l) => { setPage(p); setLimit(l); }}
          onSort={(f, o) => { setSortField(f); setSortOrder(o); setPage(1); }}
          sortField={sortField}
          sortOrder={sortOrder}
          emptyMessage="No hotels found."
        />
      </div>
    </div>
  );
};

export default HotelsPage;
