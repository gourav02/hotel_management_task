import { useState, useCallback, useEffect } from 'react';
import { getUserList } from '../api/users';
import type { User } from '../api/users';
import ReusableTable from '../components/ReusableTable';
import type { ColumnConfig } from '../components/ReusableTable';
import ReusableFilter from '../components/ReusableFilter';
import type { FilterFieldConfig } from '../components/ReusableFilter';
import { Toast } from 'primereact/toast';
import { useRef } from 'react';

const filterConfig: FilterFieldConfig[] = [
  {
    key: 'search',
    label: 'Search',
    type: 'text',
    placeholder: 'Search by name, email or phone',
  },
];

const columns: ColumnConfig<User>[] = [
  {
    field: 'name',
    header: 'Name',
    sortable: true,
  },
  {
    field: 'email',
    header: 'Email',
    sortable: true,
  },
  {
    field: 'phone',
    header: 'Phone',
    sortable: false,
  },
  {
    field: 'createdAt',
    header: 'Created Date',
    sortable: true,
    body: (row: User) => new Date(row.createdAt).toLocaleDateString('en-IN'),
  },
];

const UsersPage = () => {
  const toast = useRef<Toast>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [totalRecords, setTotalRecords] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [sortField, setSortField] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [filters, setFilters] = useState<Record<string, string>>({});

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getUserList({ ...filters, page, limit, sortField, sortOrder });
      setUsers(res.data);
      setTotalRecords(res.pagination.total);
    } catch {
      toast.current?.show({ severity: 'error', summary: 'Error', detail: 'Failed to fetch users' });
    } finally {
      setLoading(false);
    }
  }, [filters, page, limit, sortField, sortOrder]);

  useEffect(() => {
    void fetchUsers();
  }, [fetchUsers]);

  const handleApply = (vals: Record<string, string>) => {
    setFilters(vals);
    setPage(1);
  };

  const handleClear = () => {
    setFilters({});
    setPage(1);
  };

  const handlePageChange = (newPage: number, newLimit: number) => {
    setPage(newPage);
    setLimit(newLimit);
  };

  const handleSort = (field: string, order: 'asc' | 'desc') => {
    setSortField(field);
    setSortOrder(order);
    setPage(1);
  };

  return (
    <div className="p-4">
      <Toast ref={toast} />
      <div className="flex align-items-center mb-4">
        <h2 className="m-0 text-2xl font-bold text-900">Users</h2>
      </div>

      <ReusableFilter config={filterConfig} onApply={handleApply} onClear={handleClear} />

      <div className="surface-card border-round shadow-1 p-3">
        <ReusableTable
          data={users}
          columns={columns}
          loading={loading}
          totalRecords={totalRecords}
          page={page}
          limit={limit}
          onPageChange={handlePageChange}
          onSort={handleSort}
          sortField={sortField}
          sortOrder={sortOrder}
          emptyMessage="No users found."
        />
      </div>
    </div>
  );
};

export default UsersPage;
