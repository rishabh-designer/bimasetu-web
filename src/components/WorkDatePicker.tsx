import { DatePicker, DatePickerProps } from 'antd';
import { useWorkCalendar } from '../hooks/useWorkCalendar';
import { FieldDatePicker, type FieldDatePickerProps } from './FieldInput';

export function FieldWorkDatePicker({
  from = 'today',
  ...props
}: Omit<FieldDatePickerProps, 'disabledDate'> & { from?: 'today' | 'tomorrow' }) {
  const wc = useWorkCalendar();
  return <FieldDatePicker disabledDate={(d) => wc.disabledDate(d, { from })} {...props} />;
}

export function FieldWorkDateTimePicker(
  props: Omit<FieldDatePickerProps, 'disabledDate' | 'disabledTime' | 'showTime'>,
) {
  const wc = useWorkCalendar();
  return (
    <FieldDatePicker
      showTime={{ format: 'HH:mm', minuteStep: 15 }}
      disabledDate={(d) => wc.disabledDate(d)}
      disabledTime={(d) => wc.disabledTime(d)}
      {...props}
    />
  );
}

/**
 * Date pickers for scheduling a call, meeting or follow-up (feedback #12): weekends, holidays and — for a
 * time — hours outside the working day are greyed out. Form.Item passes value / onChange through.
 */
export function WorkDateTimePicker(props: DatePickerProps) {
  const wc = useWorkCalendar();
  return (
    <DatePicker
      showTime={{ format: 'HH:mm', minuteStep: 15 }}
      format="D MMM YYYY, HH:mm"
      className="w-full"
      showNow={false}
      disabledDate={(d) => wc.disabledDate(d)}
      disabledTime={(d) => wc.disabledTime(d)}
      {...props}
    />
  );
}

export function WorkDatePicker({
  from = 'today',
  ...props
}: DatePickerProps & { from?: 'today' | 'tomorrow' }) {
  const wc = useWorkCalendar();
  return (
    <DatePicker
      format="D MMM YYYY"
      className="w-full"
      disabledDate={(d) => wc.disabledDate(d, { from })}
      {...props}
    />
  );
}
