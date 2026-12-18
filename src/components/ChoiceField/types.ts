export interface ChoiceOption<T> {
  label: string;
  value: T;
  /** a line under the option saying what picking it means (turns the pills into option cards) */
  note?: string;
}

export interface ChoiceFieldProps<T> {
  /** two options (Yes / No, or a detailed pair with notes) */
  options: ChoiceOption<T>[];
  value?: T;
  onChange?: (value: T) => void;
  /** the question, read out for the radio group */
  'aria-label'?: string;
  /** set by antd's Form.Item, so its label points here */
  id?: string;
  /** number of columns in the grid; defaults to 2 */
  cols?: 2 | 3 | 4;
}
