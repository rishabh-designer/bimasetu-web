import { Select } from 'antd';
import { useEffect, useState } from 'react';
import mastersService from '../services/masters';

/**
 * The fire form's pincode, as on the website: the pincodes of the district picked above (BK's pincode master).
 * Before a district is picked, or for a pincode not on the list, the 6 digits can be typed.
 */
export default function PincodeSelect({
  district,
  value,
  onChange,
  disabled,
}: {
  district?: string | null;
  value?: string | null;
  onChange?: (v: string | null) => void;
  disabled?: boolean;
}) {
  const [options, setOptions] = useState<
    { pincode: string; city: string | null }[]
  >([]);
  const [loading, setLoading] = useState(false);
  const [typed, setTyped] = useState('');
  useEffect(() => {
    let live = true;
    if (!district) {
      setOptions([]);
      return;
    }
    setLoading(true);
    mastersService
      .pincodes(district)
      .then((rows) => live && setOptions(rows))
      .catch(() => live && setOptions([]))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [district]);
  const list = options.map((o) => ({
    value: o.pincode,
    label: o.city ? `${o.pincode} · ${o.city}` : o.pincode,
  }));
  if (value && !list.some((o) => o.value === value))
    list.unshift({ value, label: value });
  if (/^\d{6}$/.test(typed) && !list.some((o) => o.value === typed))
    list.unshift({ value: typed, label: typed });
  return (
    <Select
      showSearch
      allowClear
      loading={loading}
      disabled={disabled}
      placeholder={
        district
          ? 'Pick the pincode'
          : 'Pick the district first, or type the pincode'
      }
      value={value || undefined}
      onSearch={(s) => setTyped(s.replace(/\D/g, '').slice(0, 6))}
      onChange={(v) => onChange?.(v ?? null)}
      options={list}
      optionFilterProp="label"
    />
  );
}
