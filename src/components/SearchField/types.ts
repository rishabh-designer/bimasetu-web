export interface SearchFieldProps {
  placeholder: string;
  /** runs on Enter with the trimmed text, and with '' when the field is cleared (or on every keystroke when live) */
  onSearch: (q: string) => void;
  /** filter as the user types, for a short list already on screen; otherwise it searches on Enter */
  live?: boolean;
  /** names the field for screen readers; defaults to the placeholder */
  'aria-label'?: string;
  className?: string;
}
