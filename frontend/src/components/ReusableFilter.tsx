import { useState, useCallback } from 'react';
import { InputText } from 'primereact/inputtext';
import { Dropdown } from 'primereact/dropdown';
import { Calendar } from 'primereact/calendar';
import { Button } from 'primereact/button';
import type { Nullable } from 'primereact/ts-helpers';

export type FilterFieldType = 'text' | 'dropdown' | 'date';

export interface DropdownOption {
  label: string;
  value: string | number;
}

export interface FilterFieldConfig {
  key: string;
  label: string;
  type: FilterFieldType;
  placeholder?: string;
  options?: DropdownOption[];
  optionsKey?: string;
}

interface ReusableFilterProps {
  config: FilterFieldConfig[];
  onApply: (values: Record<string, string>) => void;
  onClear: () => void;
  extraActions?: React.ReactNode;
}

const ReusableFilter = ({ config, onApply, onClear, extraActions }: ReusableFilterProps) => {
  const initialValues = useCallback(
    () => config.reduce<Record<string, string | number>>((acc, f) => ({ ...acc, [f.key]: '' }), {}),
    [config]
  );

  const [values, setValues] = useState<Record<string, string | number>>(initialValues);
  const [dateValues, setDateValues] = useState<Record<string, Nullable<Date>>>({});

  const handleChange = (key: string, value: string | number) => {
    setValues((prev) => ({ ...prev, [key]: value ?? '' }));
  };

  const handleDateChange = (key: string, date: Nullable<Date>) => {
    setDateValues((prev) => ({ ...prev, [key]: date }));
    const iso = date ? date.toISOString().split('T')[0] : '';
    setValues((prev) => ({ ...prev, [key]: iso }));
  };

  const handleApply = () => {
    const filtered = Object.fromEntries(
      Object.entries(values)
        .filter(([, v]) => v !== '' && v !== undefined && v !== null)
        .map(([k, v]) => [k, String(v)])
    );
    onApply(filtered);
  };

  const handleClear = () => {
    setValues(initialValues());
    setDateValues({});
    onClear();
  };

  return (
    <div className="p-4 mb-3 surface-card border-round shadow-1">
      <div className="flex flex-wrap gap-3 align-items-end">
        {config.map((field) => (
          <div key={field.key} className="flex flex-column gap-1" style={{ minWidth: '180px' }}>
            <label className="text-sm font-medium text-600">{field.label}</label>

            {field.type === 'text' && (
              <InputText
                value={String(values[field.key] ?? '')}
                onChange={(e) => handleChange(field.key, e.target.value)}
                placeholder={field.placeholder ?? `Search ${field.label}`}
                className="p-inputtext-sm"
              />
            )}

            {field.type === 'dropdown' && (
              <Dropdown
                value={values[field.key] ?? ''}
                options={field.options ?? []}
                onChange={(e) => handleChange(field.key, e.value ?? '')}
                placeholder={field.placeholder ?? `Select ${field.label}`}
                showClear
                className="p-inputtext-sm"
                style={{ minWidth: '180px' }}
              />
            )}

            {field.type === 'date' && (
              <Calendar
                value={dateValues[field.key] ?? null}
                onChange={(e) => handleDateChange(field.key, e.value ?? null)}
                placeholder={field.placeholder ?? 'Select date'}
                dateFormat="yy-mm-dd"
                showIcon
                className="p-inputtext-sm"
              />
            )}
          </div>
        ))}

        <div className="flex gap-2 align-items-end mt-2">
          <Button
            label="Apply Filters"
            icon="pi pi-filter"
            onClick={handleApply}
            className="p-button-sm"
          />
          <Button
            label="Clear Filters"
            icon="pi pi-times"
            onClick={handleClear}
            className="p-button-sm p-button-outlined p-button-secondary"
          />
          {extraActions}
        </div>
      </div>
    </div>
  );
};

export default ReusableFilter;
