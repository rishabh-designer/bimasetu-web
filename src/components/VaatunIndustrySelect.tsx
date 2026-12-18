import { Input, Select } from 'antd';
import { useEffect, useState } from 'react';
import mastersService from '../services/masters';

/**
 * An account's industry, picked from Vaatun's company industries (Vaatun gets it when BimaSetu creates the account
 * there). An industry typed before the list existed stays shown until it is changed. When Vaatun's list cannot be read,
 * the field takes typed text.
 */
export default function VaatunIndustrySelect({
  value,
  onChange,
  disabled,
}: {
  value?: string | null;
  onChange?: (v: string | undefined) => void;
  disabled?: boolean;
}) {
  const [list, setList] = useState<{ id: number; name: string }[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    mastersService
      .vaatunIndustries()
      .then(setList)
      .catch(() => setFailed(true));
  }, []);
  const options = (list || []).map((i) => ({ value: i.name, label: i.name }));
  if (value && !options.some((o) => o.value === value)) {
    options.unshift({ value, label: `${value} (not on Vaatun's list)` });
  }
  if (failed || (list && !list.length)) {
    return (
      <Input
        maxLength={120}
        disabled={disabled}
        value={value || ''}
        onChange={(e) => onChange?.(e.target.value || undefined)}
      />
    );
  }
  return (
    <Select
      showSearch
      allowClear
      disabled={disabled}
      loading={!list}
      placeholder="Pick from Vaatun's industries"
      optionFilterProp="label"
      value={value || undefined}
      onChange={(v) => onChange?.(v)}
      options={options}
    />
  );
}
