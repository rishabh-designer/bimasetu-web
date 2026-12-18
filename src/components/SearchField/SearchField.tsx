/**
 * A page's search box, drawn like the sidebar's "Search Anything": one white field, 10px corners, a 0.5px grey
 * line that turns lilac on hover and focus, muted text, and the sidebar's 12px search glyph inside on the right.
 * No separate search button: Enter searches, and clearing the field (its x) clears the search; with `live`, it
 * filters as you type.
 *
 * Usage: <SearchField placeholder="Account, product or opportunity id" onSearch={setQ} />
 */
import { Input } from 'antd';
import clsx from 'clsx';
import { useState } from 'react';
import searchIcon from '../../assets/sidebar/search.svg';
import type { SearchFieldProps } from './types';

export function SearchField({
  placeholder,
  onSearch,
  live = false,
  'aria-label': ariaLabel,
  className,
}: SearchFieldProps) {
  const [value, setValue] = useState('');
  return (
    <Input
      allowClear
      value={value}
      placeholder={placeholder}
      aria-label={ariaLabel || placeholder}
      onChange={(e) => {
        setValue(e.target.value);
        if (live) onSearch(e.target.value.trim());
        // the x empties the field in one go: treat that as clearing the search
        else if (!e.target.value) onSearch('');
      }}
      onPressEnter={() => onSearch(value.trim())}
      suffix={
        <img
          src={searchIcon}
          width={12}
          height={12}
          alt=""
          className="shrink-0"
        />
      }
      className={clsx(
        'h-10 rounded-[10px] !border-[0.5px] !border-solid !border-side-line bg-neutral-0 px-3 !shadow-none transition-colors',
        'hover:!border-side-focus focus-within:!border-side-focus',
        '[&_.ant-input]:!text-sm [&_.ant-input]:font-medium [&_.ant-input]:text-side-ink',
        '[&_.ant-input::placeholder]:!text-side-muted [&_.ant-input-suffix]:gap-2',
        className,
      )}
    />
  );
}
