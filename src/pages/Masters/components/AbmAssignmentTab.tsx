import { ArrowDownOutlined, ArrowUpOutlined } from '@ant-design/icons';
import { App, Skeleton, Switch, Table } from 'antd';
import { useState } from 'react';
import Button from '../../../components/Button';
import { Chip } from '../../../components/Chips';
import { useAuth } from '../../../context/AuthContext';
import { useApi } from '../../../hooks/useApi';
import abmService, {
  AbmAssignmentConfig,
  AbmPoolMember,
} from '../../../services/abmAssignment';
import { errorMessage, fmtDate } from '../../../utils/format';
import { toast } from '../../../components/Toast';

/**
 * ABM assignment (v75): who becomes a customer's ABM. It runs at Payment Completed, with the RM, once per
 * company — the ABM stays for the customer's lifetime. Separate from lead assignment and RM allocation.
 */
export default function AbmAssignmentTab() {
  const { user } = useAuth();
  const { message } = App.useApp();
  const api = useApi(() => abmService.config(), []);
  const [busy, setBusy] = useState(false);
  const canEdit = user?.role === 'ADMIN';
  const c = api.data;
  if (!c) return <Skeleton active />;

  const save = async (
    work: () => Promise<AbmAssignmentConfig>,
    done: string,
  ) => {
    setBusy(true);
    try {
      api.setData(await work());
      toast.success(done);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const write = (pool: AbmPoolMember[], done: string) =>
    save(
      () =>
        abmService.savePool(
          pool.map((p) => ({ userId: p.userId, inPool: p.inPool })),
        ),
      done,
    );
  const move = (i: number, d: number) => {
    const next = [...c.pool];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    write(next, `${c.pool[i].name} moved ${d < 0 ? 'up' : 'down'}`);
  };

  return (
    <>
      <div className="mb-4 rounded-lg border border-neutral-200 p-4 text-sm text-neutral-700">
        <div className="mb-2 text-md-sb text-neutral-900">The rule</div>
        <ol className="m-0 pl-5">
          <li>
            <b>Existing customer</b> - the account already has an ABM: no new
            assignment.
          </li>
          <li>
            <b>Sourced by ABM</b> - if an ABM handed the customer off, that ABM.
          </li>
          <li>
            <b>Round robin</b> - otherwise the next ABM executive below, in
            order, skipping anyone marked out. This includes an RM’s own manual
            opportunity on an account with no ABM.
          </li>
        </ol>
        <div className="mt-2 text-xs text-neutral-500">
          The ABM manager is never in the pool, and can reassign a customer’s
          ABM from the account page. The ABM is co-owner with the RM: they see
          the customer’s opportunities and act on them after payment, and get
          their own tasks (Masters · Tasks → a post-sales task with Role ABM).
        </div>
      </div>

      <div className="mb-2 flex items-center justify-between">
        <div className="text-md-sb text-neutral-900">Round-robin pool</div>
        {canEdit && (
          <Button
            size="sm"
            variant="secondary-neutral"
            loading={busy}
            onClick={() =>
              save(() => abmService.reset(), 'Rotation restarts at the top')
            }
          >
            Start again from the top
          </Button>
        )}
      </div>
      <Table<AbmPoolMember>
        className="line-table-wrap"
        rowKey="userId"
        size="middle"
        pagination={false}
        dataSource={c.pool}
        columns={[
          { title: 'Order', width: 70, render: (_, __, i) => i + 1 },
          {
            title: 'ABM executive',
            render: (_, p) => (
              <span className={p.inPool ? '' : 'text-neutral-400'}>
                {p.name}{' '}
                {p.userId === c.nextUserId && <Chip tone="violet">Next</Chip>}
                {!p.active && (
                  <Chip>{p.invited ? 'Invite sent' : 'Inactive'}</Chip>
                )}
              </span>
            ),
          },
          {
            title: 'In pool',
            render: (_, p, i) => (
              <Switch
                size="small"
                checked={p.inPool}
                disabled={!canEdit || busy}
                onChange={(on) =>
                  write(
                    c.pool.map((x, j) => (j === i ? { ...x, inPool: on } : x)),
                    on
                      ? `${p.name} is back in the pool`
                      : `${p.name} is out - skipped until back in`,
                  )
                }
              />
            ),
          },
          { title: 'Customers', dataIndex: 'customers' },
          { title: 'By round robin', dataIndex: 'byRoundRobin' },
          {
            title: 'Last assigned',
            render: (_, p) => fmtDate(p.lastAssignedAt),
          },
          ...(canEdit
            ? [
                {
                  title: '',
                  width: 90,
                  render: (_: unknown, __: AbmPoolMember, i: number) => (
                    <span className="flex gap-2 text-neutral-500">
                      <button
                        type="button"
                        disabled={!i || busy}
                        className="border-none bg-transparent"
                        onClick={() => move(i, -1)}
                      >
                        <ArrowUpOutlined />
                      </button>
                      <button
                        type="button"
                        disabled={i === c.pool.length - 1 || busy}
                        className="border-none bg-transparent"
                        onClick={() => move(i, 1)}
                      >
                        <ArrowDownOutlined />
                      </button>
                    </span>
                  ),
                },
              ]
            : []),
        ]}
      />
      <div className="mt-3 text-sm text-neutral-600">
        {c.nextInTurn.length ? (
          <>
            Next in turn: <b>{c.nextInTurn.join(' → ')}</b> …
          </>
        ) : (
          <span className="text-error-700">
            Nobody is in the pool - customers not sourced by an ABM get no ABM
            until someone is added.
          </span>
        )}
      </div>
    </>
  );
}
