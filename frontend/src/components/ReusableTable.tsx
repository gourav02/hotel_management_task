import { DataTable, type DataTableSortEvent } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Paginator, type PaginatorPageChangeEvent } from 'primereact/paginator';
import { ProgressSpinner } from 'primereact/progressspinner';

export interface ColumnConfig<T> {
  field: string;
  header: string;
  sortable?: boolean;
  body?: (rowData: T) => React.ReactNode;
  style?: React.CSSProperties;
}

interface ReusableTableProps<T extends object> {
  data: T[];
  columns: ColumnConfig<T>[];
  loading: boolean;
  totalRecords: number;
  page: number;
  limit: number;
  onPageChange: (page: number, limit: number) => void;
  onSort?: (field: string, order: 'asc' | 'desc') => void;
  sortField?: string;
  sortOrder?: 'asc' | 'desc';
  emptyMessage?: string;
}

const ReusableTable = <T extends object>({
  data,
  columns,
  loading,
  totalRecords,
  page,
  limit,
  onPageChange,
  onSort,
  sortField,
  sortOrder,
  emptyMessage = 'No records found.',
}: ReusableTableProps<T>) => {
  const handleSort = (e: DataTableSortEvent) => {
    if (onSort && e.sortField) {
      onSort(String(e.sortField), e.sortOrder === 1 ? 'asc' : 'desc');
    }
  };

  const handlePageChange = (e: PaginatorPageChangeEvent) => {
    onPageChange(Math.floor(e.first / e.rows) + 1, e.rows);
  };

  if (loading) {
    return (
      <div className="flex justify-content-center align-items-center" style={{ minHeight: '200px' }}>
        <ProgressSpinner style={{ width: '50px', height: '50px' }} />
      </div>
    );
  }

  return (
    <div>
      <DataTable
        value={data}
        lazy
        sortField={sortField}
        sortOrder={sortOrder === 'asc' ? 1 : -1}
        onSort={handleSort}
        emptyMessage={emptyMessage}
        tableStyle={{ minWidth: '50rem' }}
        className="p-datatable-sm"
      >
        {columns.map((col) => (
          <Column
            key={col.field}
            field={col.field}
            header={col.header}
            sortable={col.sortable}
            body={col.body}
            style={col.style}
          />
        ))}
      </DataTable>

      {totalRecords > 0 && (
        <Paginator
          first={(page - 1) * limit}
          rows={limit}
          totalRecords={totalRecords}
          rowsPerPageOptions={[5, 10, 20, 50]}
          onPageChange={handlePageChange}
          className="mt-2"
        />
      )}
    </div>
  );
};

export default ReusableTable;
