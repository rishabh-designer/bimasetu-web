/** idle: a grey tick. valid: a green tick. error: a red cross, a red underline, and the message in red. */
export type TextFieldStatus = 'idle' | 'valid' | 'error';

/** What the icon buttons are called for screen readers. */
export interface TextFieldLabels {
  /** the clear button; defaults to "Clear" and the field's label */
  clear?: string;
  /** the eye while the password is hidden; defaults to "Show password" */
  show?: string;
  /** the eye while the password shows; defaults to "Hide password" */
  hide?: string;
}

export interface TextFieldProps {
  /** the label above the field */
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** password adds the show/hide eye; defaults to text */
  type?: 'text' | 'email' | 'password';
  /** marks the label with a red star */
  required?: boolean;
  placeholder?: string;
  /** defaults to idle */
  status?: TextFieldStatus;
  /** the line under the field, right-aligned; red when status is error */
  message?: string;
  /** the info icon's tip, also read out with the field */
  hint?: string;
  name?: string;
  id?: string;
  autoComplete?: string;
  disabled?: boolean;
  onBlur?: () => void;
  /** the browser filled the field in (true), or it was changed after (false) */
  onAutofillChange?: (autofilled: boolean) => void;
  labels?: TextFieldLabels;
  className?: string;
}
