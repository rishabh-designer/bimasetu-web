import { Pagination } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Task } from '../services/types';
import { fmtDateTime, workingDuration, toTitleCase } from '../utils/format';
import { Chip, TaskStateChip } from './Chips';
import EmptyState from './EmptyState';

/** Tasks grouped by when they are due, not by kind (PRD §9). */
export default function TaskList({
  tasks,
  showOwner,
  actions,
  emptyTitle = 'No tasks',
  pageSize = 10,
}: {
  tasks: Task[];
  showOwner?: boolean;
  actions?: (t: Task) => React.ReactNode;
  emptyTitle?: string;
  /** QA 23: tasks per page */
  pageSize?: number;
}) {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  // QA 23: newest first (by when the task was created), 10 to a page
  const sorted = useMemo(
    () =>
      [...tasks].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() || b.id - a.id,
      ),
    [tasks],
  );
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  useEffect(() => {
    if (page > pages) setPage(pages);
  }, [page, pages]);
  if (!tasks.length) return <EmptyState title={emptyTitle} />;
  const shown = sorted.slice((page - 1) * pageSize, page * pageSize);
  return (
    <>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {shown.map((t) => (
          <li
            key={t.id}
            className="flex flex-wrap items-center gap-3 rounded-lg border-hairline border-solid border-transparent p-3 transition-[background-color,border-color,box-shadow] duration-150 hover:border-neutral-0 hover:bg-neutral-0 hover:shadow-glow motion-reduce:transition-none"
          >
            <TaskStateChip state={t.state} />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-neutral-900">
                {t.title} <Chip className="ml-1">{t.className}</Chip>
                {t.role === 'ABM' && (
                  <Chip className="ml-1" tone="violet">
                    ABM
                  </Chip>
                )}
                {t.sharedWith && (
                  <Chip className="ml-1" tone="blue">
                    Shared with {t.sharedWith}
                  </Chip>
                )}
              </div>
              <div className="mt-0.5 text-xs text-neutral-500">
                {t.state === 'OVERDUE' || t.state === 'ESCALATED'
                  ? `Overdue ${workingDuration(t.overdueWorkingMinutes)}`
                  : t.state === 'DONE'
                    ? `Done ${fmtDateTime(t.doneAt)}${t.closeReason ? ` · ${t.closeReason}` : t.doneBySystem ? ' · by the system' : ''}`
                    : `Due ${fmtDateTime(t.dueAt)}`}
                {!t.doneAt &&
                  t.isCall &&
                  t.contactName &&
                  ` · ${t.contactName}${t.contactMobile ? ` ${t.contactMobile}` : ''}`}
                {!t.doneAt &&
                  t.escalateAt &&
                  t.state !== 'ESCALATED' &&
                  t.escalatesTo &&
                  ` · escalates to ${t.escalatesTo} ${fmtDateTime(t.escalateAt)}`}
                {t.state === 'ESCALATED' &&
                  t.escalatesTo &&
                  ` · escalated to ${t.escalatesTo}`}
                {t.prospectId && (
                  <>
                    {' · '}
                    <button
                      type="button"
                      className="border-none bg-transparent p-0 text-xs text-primary-400 hover:underline"
                      onClick={() => navigate(`/prospects/${t.prospectId}`)}
                    >
                      {toTitleCase(t.accountName)} · {t.prospectCode}
                    </button>
                  </>
                )}
                {t.lineId && (
                  <>
                    {' · '}
                    <button
                      type="button"
                      className="border-none bg-transparent p-0 text-xs text-primary-400 hover:underline"
                      onClick={() => navigate(`/opportunities/${t.lineId}`)}
                    >
                      {toTitleCase(t.accountName)} · {t.productName}
                    </button>
                  </>
                )}
                {showOwner && ` · ${t.ownerName}`}
                {t.ruleCode && ` · ${t.ruleCode}`}
              </div>
            </div>
            {actions && <div className="flex gap-2">{actions(t)}</div>}
          </li>
        ))}
      </ul>
      {sorted.length > pageSize && (
        <div className="mt-3 flex justify-end">
          <Pagination
            size="small"
            current={page}
            pageSize={pageSize}
            total={sorted.length}
            showSizeChanger={false}
            showTotal={(total, [from, to]) => `${from}–${to} of ${total}`}
            onChange={setPage}
          />
        </div>
      )}
    </>
  );
}
