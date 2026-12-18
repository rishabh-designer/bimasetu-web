import { NetraBotCycle } from './NetraBotCycle';

/**
 * EmptyState: what a section shows when it has nothing in it (PRD §3.4). NetraBot waits and searches in a
 * loop, over a title and an optional line on what would fill the section.
 * Usage: <EmptyState title="No RFQ yet" body="Create the product's digital RFQ." />
 */
export interface EmptyStateProps {
  title: string;
  body?: React.ReactNode;
}

export default function EmptyState({ title, body }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-neutral-300 px-6 py-8 text-center">
      <NetraBotCycle className="mb-2" />
      <div className="text-sm font-semibold text-neutral-700">{title}</div>
      {body && (
        <div className="mt-1 max-w-md text-xs text-neutral-500">{body}</div>
      )}
    </div>
  );
}
