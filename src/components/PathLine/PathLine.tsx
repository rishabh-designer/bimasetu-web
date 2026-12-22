import { Link } from 'react-router-dom';

/**
 * PathLine: the trail above a detail page's title, e.g. Opportunities / Acme Ltd / OP-21166. Earlier steps are
 * links in secondary neutral, Primary 500 on hover or keyboard focus; the last step is the page itself, in
 * ink. Steps sit 12px apart, divided by slashes.
 * Usage:
 *   <PathLine
 *     label="Opportunity path"
 *     items={[
 *       { label: 'Opportunities', to: '/opportunities' },
 *       { label: 'Acme Ltd', to: '/accounts/7' },
 *       { label: 'OP-21166' },
 *     ]}
 *   />
 */
export interface PathLineItem {
  label: string;
  /** where the step links to; the last step never links */
  to?: string;
}

export interface PathLineProps {
  items?: PathLineItem[];
  /** what the trail is, for screen readers, e.g. "Opportunity path" */
  label?: string;
  /** spacing around the trail, e.g. "mb-1" */
  className?: string;
}

export default function PathLine({
  items = [],
  label = 'Path',
  className,
}: PathLineProps) {
  return (
    <nav aria-label={label} className={className}>
      <ol className="m-0 flex list-none flex-wrap items-center gap-3 p-0 text-xs font-medium uppercase">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={index} className="flex items-center gap-3">
              {index > 0 && (
                <span aria-hidden className="text-side-faint">
                  /
                </span>
              )}
              {item.to && !isLast ? (
                <Link
                  to={item.to}
                  className="focus-ring rounded-sm text-side-muted transition-colors hover:text-primary-500 focus-visible:text-primary-500"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className="text-side-ink"
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
