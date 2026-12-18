/**
 * The icons after a field's text, in the design's own glyphs (Figma stack-suffix): clear, the
 * hint's info icon, a divider, the password eye and the status tick. Each icon keeps its drawn
 * size, so the divider runs 16px beside a 16px icon and 14px otherwise.
 *
 * Usage (inside TextField):
 *   <FieldSuffix filled status="valid" password={false} shown={false} disabled={false}
 *     labels={labels} onClear={clear} onToggleShown={toggle} />
 */
import { Tooltip } from 'antd';
import clearIcon from '../../assets/field/clear.svg';
import dividerShort from '../../assets/field/divider-short.svg';
import divider from '../../assets/field/divider.svg';
import eyeIdle from '../../assets/field/eye-idle.svg';
import eye from '../../assets/field/eye.svg';
import helpSmall from '../../assets/field/help-small.svg';
import help from '../../assets/field/help.svg';
import tickError from '../../assets/field/tick-error.svg';
import tickValid from '../../assets/field/tick-valid.svg';
import tick from '../../assets/field/tick.svg';
import type { TextFieldLabels, TextFieldStatus } from './types';

export interface FieldSuffixProps {
  /** the field has text: shows clear, and the hint and tick step down a size */
  filled: boolean;
  status: TextFieldStatus;
  hint?: string;
  /** adds the show/hide eye */
  password: boolean;
  /** the password shows as text */
  shown: boolean;
  disabled: boolean;
  labels: Required<TextFieldLabels>;
  onClear: () => void;
  onToggleShown: () => void;
}

const TICKS: Record<TextFieldStatus, string> = {
  idle: tick,
  valid: tickValid,
  error: tickError,
};

export function FieldSuffix({
  filled,
  status,
  hint,
  password,
  shown,
  disabled,
  labels,
  onClear,
  onToggleShown,
}: FieldSuffixProps) {
  // the stack is 16px tall beside the 16px hint, eye or grey tick; 14px beside the green or red one
  const tall = !filled || password || status === 'idle';
  return (
    <span className="flex shrink-0 items-center gap-2">
      {filled && !disabled && (
        // the keyboard clears by selecting the text, so the button stays out of the tab order
        <button
          type="button"
          tabIndex={-1}
          aria-label={labels.clear}
          onClick={onClear}
          className="flex cursor-pointer items-center border-none bg-transparent p-0"
        >
          <img src={clearIcon} alt="" className="block" />
        </button>
      )}
      {hint && (
        // the tip is also tied to the input, so it isn't a tab stop of its own
        <Tooltip title={hint}>
          <span className="flex cursor-help items-center">
            <img src={filled ? helpSmall : help} alt="" className="block" />
          </span>
        </Tooltip>
      )}
      <span aria-hidden className="relative w-0 shrink-0 self-stretch">
        {/* the line's square caps overhang the stack by a quarter pixel, as drawn */}
        <img
          src={tall ? divider : dividerShort}
          alt=""
          className="absolute left-[-0.25px] top-[-0.25px] block max-w-none"
        />
      </span>
      {password && (
        <button
          type="button"
          disabled={!filled || disabled}
          aria-label={shown ? labels.hide : labels.show}
          onClick={onToggleShown}
          className="focus-ring flex cursor-pointer items-center rounded border-none bg-transparent p-0 disabled:cursor-default"
        >
          <img src={filled ? eye : eyeIdle} alt="" className="block" />
        </button>
      )}
      <img src={TICKS[status]} alt="" aria-hidden className="block" />
    </span>
  );
}
