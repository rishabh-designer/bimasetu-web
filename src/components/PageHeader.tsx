import { Segmented } from 'antd';
import clsx from 'clsx';
import { useAuth } from '../context/AuthContext';
import { Scope } from '../services/types';

/**
 * Page title + subtitle + actions. For managers and the Administrator it also
 * carries the My / Team (/ All) view switch that scopes lists (PRD §3.4).
 */
export default function PageHeader({
  title,
  subtitle,
  actions,
  showScope,
  divider = true,
  avatar,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  showScope?: boolean;
  /** the Ikkat Line under the title; Home moves it below its Renewals numbers */
  divider?: boolean;
  /** BimaEndorse's greeting row (Home): the avatar, then 12px on, a smaller 26px title over a 12px muted-violet line */
  avatar?: React.ReactNode;
}) {
  const { user, scope, setScope } = useAuth();
  const scopeOptions: { label: string; value: Scope }[] =
    user?.role === 'ADMIN'
      ? [
          { label: 'Company-wide', value: 'all' },
          { label: 'My own book', value: 'mine' },
        ]
      : (user?.role === 'MGR' || user?.role === 'RM_HEAD') &&
          (user.teamSize || 0) > 0
        ? [
            { label: 'My team', value: 'team' },
            { label: 'My own book', value: 'mine' },
          ]
        : [];
  return (
    <div className="mb-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          {avatar}
          <div className="min-w-0">
            {/* the prototype's .h1 / .sub; with an avatar, Endorse's greeting (its title and date line, stacked
                the other way up: title first) */}
            <h1
              className={clsx(
                'm-0',
                avatar
                  ? 'text-[26px] font-semibold leading-none tracking-[-0.6px] text-side-cta'
                  : 'text-[2rem] font-bold leading-tight tracking-[-0.4px] text-primary-400',
              )}
            >
              {title}
            </h1>
            {subtitle && (
              <div
                className={clsx(
                  'mt-1 max-w-[680px] font-medium',
                  avatar
                    ? 'text-xs leading-none text-side-brand-muted'
                    : 'text-sm leading-tight text-neutral-400',
                )}
              >
                {subtitle}
              </div>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {showScope && scopeOptions.length > 0 && (
            <Segmented<Scope>
              options={scopeOptions}
              value={scope}
              onChange={(v) => setScope(v)}
            />
          )}
          {actions}
        </div>
      </div>
      {divider && <div role="separator" aria-hidden className="ikkat-line" />}
    </div>
  );
}
