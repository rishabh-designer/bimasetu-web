import {
  Alert,
  App,
  Checkbox,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Radio,
  Select,
  Skeleton,
  Table,
} from 'antd';
import { useState } from 'react';
import Button from '../../../components/Button';
import { Chip } from '../../../components/Chips';
import { useAuth, useMasters } from '../../../context/AuthContext';
import { useApi } from '../../../hooks/useApi';
import rmService, {
  Designation,
  FallbackKind,
  Param,
  RmAllocationConfig,
  RmOwner,
  RmTestResult,
} from '../../../services/rmAllocation';
import { errorMessage } from '../../../utils/format';
import { PillSwitch } from '../../Home/HomeTabs';
import { toast } from '../../../components/Toast';

const inr = (n: number) => `₹${Number(n).toLocaleString('en-IN')}`;
const LEVEL_TONE: Record<Designation, 'violet' | 'amber' | 'blue' | 'neutral'> =
  {
    VP: 'violet',
    AVP: 'amber',
    SRM: 'blue',
    RM: 'neutral',
  };
const LevelChip = ({ l }: { l: Designation }) => (
  <Chip tone={LEVEL_TONE[l]}>{l}</Chip>
);
const FALLBACK: Record<FallbackKind, [string, string]> = {
  SALES: [
    'Opportunity · Sales',
    'When Lead assignment finds nobody for a new website lead.',
  ],
  POST_SALES: [
    'Opportunity · Post-sales',
    'When RM allocation finds no RM at Payment Completed.',
  ],
  ABM: ['ABM', 'When the ABM round-robin pool is empty at Payment Completed.'],
};

/**
 * RM allocation (prototype v75.21 · feedback #6): which RM owns an account after the sale. It runs at Payment
 * Completed, on an account's first policy only. Bands · Owners · Regions, Test an account, and the fallback users.
 */
export default function RmAllocationTab() {
  const { user } = useAuth();
  const { message } = App.useApp();
  const api = useApi(() => rmService.config(), []);
  const [tab, setTab] = useState<'bands' | 'owners' | 'regions' | 'fallbacks'>(
    'bands',
  );
  const [owner, setOwner] = useState<RmOwner | 'new' | null>(null);
  const [testing, setTesting] = useState(false);
  const [busy, setBusy] = useState(false);
  const admin = user?.role === 'ADMIN';
  const c = api.data;
  if (!c) return <Skeleton active />;

  const run = async (work: () => Promise<RmAllocationConfig>, done: string) => {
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

  return (
    // the RM allocation section, open under Masters' tabs: how it works, the views as chips (the second level, on
    // the right) with Test an account, then the view. The explainer keeps its frame: a titled note, not the list.
    <div className="flex flex-col gap-3">
      <div className="rounded-lg border border-neutral-200 p-4 text-sm text-neutral-700">
        <div className="mb-1 text-md-sb text-neutral-900">
          How the owner is decided
        </div>
        Each parameter that is present - the payment premium (GWP), net revenue,
        insurance expense and EB expense - maps to a designation. The highest
        one wins. The account’s state gives the region. The owners at that
        designation and region take turns; nobody there → the Post-sales
        fallback user. It runs at Payment Completed on an account’s first policy
        - once an account has an RM it stays with them.
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
          <PillSwitch<typeof tab>
            label="View"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'bands', label: 'Bands' },
              {
                value: 'owners',
                label: `Owners${c.emptyCells ? ` · ${c.emptyCells} empty` : ''}`,
              },
              { value: 'regions', label: 'Regions' },
              { value: 'fallbacks', label: 'Fallback users' },
            ]}
          />
          {admin ? (
            <Button size="sm" onClick={() => setTesting(true)}>
              Test an account
            </Button>
          ) : (
            <Chip>View only</Chip>
          )}
        </div>
      </div>

      {/* one wrapper, so each view keeps its own spacing inside the stack */}
      <div>
        {tab === 'bands' && <Bands c={c} admin={admin} busy={busy} run={run} />}
        {tab === 'owners' && (
          <>
            <div className="mb-2 text-md-sb text-neutral-900">
              Coverage · region × designation{' '}
              {c.emptyCells > 0 && <Chip tone="red">{c.emptyCells} empty</Chip>}
            </div>
            <Table
              className="line-table-wrap"
              rowKey="region"
              size="small"
              pagination={false}
              dataSource={c.coverage}
              columns={[
                {
                  title: 'Region',
                  dataIndex: 'region',
                  render: (r) => <b>{r}</b>,
                },
                ...c.levels.map((l, i) => ({
                  title: <LevelChip l={l} />,
                  key: l,
                  render: (
                    _: unknown,
                    row: RmAllocationConfig['coverage'][number],
                  ) => {
                    const cell = row.cells[i];
                    return cell.owners.length ? (
                      <div>
                        {cell.owners.map((o) => (
                          <div key={o.userId}>
                            {o.name}{' '}
                            {o.next && (
                              <span className="text-xs font-semibold text-warning-700">
                                · next
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <span className="text-error-600">None</span>
                    );
                  },
                })),
              ]}
            />
            <div className="mb-2 mt-6 flex items-center justify-between">
              <div className="text-md-sb text-neutral-900">Owners</div>
              {admin && (
                <Button size="sm" onClick={() => setOwner('new')}>
                  Add owner
                </Button>
              )}
            </div>
            <Table<RmOwner>
              className="line-table-wrap"
              rowKey="userId"
              size="middle"
              pagination={false}
              dataSource={c.owners}
              columns={[
                {
                  title: 'Name',
                  render: (_, o) => (
                    <span>
                      {o.name} {!o.active && <Chip>Inactive</Chip>}
                    </span>
                  ),
                },
                {
                  title: 'Designation',
                  render: (_, o) => <LevelChip l={o.designation} />,
                },
                {
                  title: 'Regions',
                  render: (_, o) => o.regions.join(', ') || '-',
                },
                {
                  title: 'Accounts held',
                  dataIndex: 'accountsHeld',
                  align: 'right',
                },
                {
                  title: '',
                  align: 'right',
                  render: (_, o) =>
                    admin && (
                      <Button
                        size="sm"
                        variant="secondary-neutral"
                        onClick={() => setOwner(o)}
                      >
                        Edit
                      </Button>
                    ),
                },
              ]}
            />
            <div className="mt-2 text-xs text-neutral-500">
              An empty cell means an account that lands there goes to the
              Post-sales fallback user (Fallback users).
            </div>
          </>
        )}
        {tab === 'regions' && (
          <div className="grid gap-4 md:grid-cols-3">
            {c.regions.map((r) => {
              const sts = c.states.filter((s) => s.region === r);
              return (
                <div
                  key={r}
                  className="rounded-lg border border-neutral-200 p-3"
                >
                  <div className="mb-2 text-md-sb">
                    {r}{' '}
                    <span className="text-xs text-neutral-500">
                      · {sts.length}
                    </span>
                  </div>
                  {sts.map((s) => (
                    <div
                      key={s.state}
                      className="mb-1 flex items-center justify-between gap-2 text-sm"
                    >
                      <span>{s.state}</span>
                      {admin && (
                        <Select
                          size="small"
                          className="w-32"
                          value={s.region}
                          disabled={busy}
                          onChange={(v) =>
                            run(
                              () => rmService.saveState(s.state, v),
                              `${s.state} → ${v}`,
                            )
                          }
                          options={c.regions.map((x) => ({
                            value: x,
                            label: x,
                          }))}
                        />
                      )}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
        {tab === 'fallbacks' && (
          <Fallbacks c={c} admin={admin} busy={busy} run={run} />
        )}
      </div>

      {owner && (
        <OwnerModal
          c={c}
          owner={owner}
          onClose={() => setOwner(null)}
          onSaved={(next, msg) => {
            api.setData(next);
            setOwner(null);
            toast.success(msg);
          }}
        />
      )}
      {testing && (
        <TestModal
          c={c}
          onClose={() => setTesting(false)}
          onAssigned={() => api.reload()}
        />
      )}
    </div>
  );
}

function Bands({
  c,
  admin,
  busy,
  run,
}: {
  c: RmAllocationConfig;
  admin: boolean;
  busy: boolean;
  run: (w: () => Promise<RmAllocationConfig>, done: string) => void;
}) {
  const [draft, setDraft] = useState<Record<string, number | null>>({});
  const key = (p: Param, l: string) => `${p}|${l}`;
  return (
    <>
      <Table
        className="line-table-wrap"
        rowKey="level"
        size="middle"
        pagination={false}
        dataSource={c.levels.map((l) => ({ level: l }))}
        columns={[
          { title: 'Level', render: (_, r) => <LevelChip l={r.level} /> },
          ...c.bands.map((b) => ({
            title: b.label,
            key: b.param,
            render: (_: unknown, r: { level: Designation }) => {
              if (r.level === 'RM') return <span>Below {inr(b.from.SRM)}</span>;
              const lv = r.level as 'SRM' | 'AVP' | 'VP';
              const k = key(b.param, lv);
              const v = draft[k] !== undefined ? draft[k] : b.from[lv];
              return (
                <div className="flex items-center gap-1">
                  <span className="text-xs text-neutral-500">from</span>
                  <InputNumber
                    className="w-40"
                    min={1}
                    disabled={!admin || busy}
                    value={v ?? undefined}
                    formatter={(x) =>
                      x ? Number(x).toLocaleString('en-IN') : ''
                    }
                    parser={(x) =>
                      Number(
                        String(x).replace(/[^\d]/g, ''),
                      ) as unknown as number
                    }
                    onChange={(x) =>
                      setDraft((d) => ({ ...d, [k]: x as number | null }))
                    }
                    onBlur={() => {
                      const amount = draft[k];
                      if (amount && amount !== b.from[lv])
                        run(
                          () => rmService.saveBand(b.param, lv, amount),
                          `${b.label} · ${lv} from ${inr(amount)}`,
                        );
                    }}
                  />
                </div>
              );
            },
          })),
        ]}
      />
      <div className="mt-2 text-xs text-neutral-500">
        Each level starts at the amount shown. A band edge falls in the next
        band - exactly ₹1,00,000 GWP is SRM. Change an amount and leave the
        field to save.
      </div>
    </>
  );
}

function Fallbacks({
  c,
  admin,
  busy,
  run,
}: {
  c: RmAllocationConfig;
  admin: boolean;
  busy: boolean;
  run: (w: () => Promise<RmAllocationConfig>, done: string) => void;
}) {
  const m = useMasters();
  const roles: Record<FallbackKind, string[]> = {
    SALES: ['EXEC', 'MGR'],
    POST_SALES: ['RM', 'RM_HEAD'],
    ABM: ['ABM', 'ABM_MGR'],
  };
  return (
    <Table
      className="line-table-wrap"
      rowKey="kind"
      size="middle"
      pagination={false}
      dataSource={c.fallbacks}
      columns={[
        {
          title: 'Fallback for',
          render: (_, f) => <b>{FALLBACK[f.kind][0]}</b>,
        },
        {
          title: 'User',
          render: (_, f) =>
            admin ? (
              <Select
                className="w-64"
                disabled={busy}
                value={f.userId ?? undefined}
                placeholder="Not set"
                onChange={(v) =>
                  run(
                    () => rmService.saveFallbacks({ [f.kind]: v }),
                    'Fallback user saved',
                  )
                }
                options={m.users
                  .filter((u) => u.canOwn && roles[f.kind].includes(u.role))
                  .map((u) => ({ value: u.id, label: u.name }))}
              />
            ) : (
              f.name || <span className="text-error-600">Not set</span>
            ),
        },
        {
          title: 'Used when',
          render: (_, f) => (
            <span className="text-sm text-neutral-600">
              {FALLBACK[f.kind][1]}
            </span>
          ),
        },
      ]}
    />
  );
}

function OwnerModal({
  c,
  owner,
  onClose,
  onSaved,
}: {
  c: RmAllocationConfig;
  owner: RmOwner | 'new';
  onClose: () => void;
  onSaved: (c: RmAllocationConfig, msg: string) => void;
}) {
  const editing = owner !== 'new';
  // people are added in Masters → Users; the roster picks from them
  const [who, setWho] = useState<number | null>(editing ? owner.userId : null);
  const [name, setName] = useState(editing ? owner.name : '');
  const [level, setLevel] = useState<Designation>(
    editing ? owner.designation : 'RM',
  );
  const [regions, setRegions] = useState<string[]>(
    editing ? owner.regions : [],
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const available = c.candidates.filter((x) => !x.inRoster);
  const ok = regions.length > 0 && !!who;
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const next = await rmService.saveOwner({
        userId: who!,
        name: editing ? name : undefined,
        designation: level,
        regions,
      });
      onSaved(
        next,
        editing
          ? 'Saved'
          : `${available.find((a) => a.userId === who)?.name} added · ${level} · ${regions.join(', ')}`,
      );
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!editing) return;
    setBusy(true);
    try {
      onSaved(
        await rmService.removeOwner(owner.userId),
        `${owner.name} is off the roster - they keep the accounts they hold, but get no new ones.`,
      );
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };
  return (
    <Modal
      open
      title={editing ? 'Edit owner' : 'Add owner'}
      onCancel={onClose}
      footer={
        <div className="flex justify-between">
          <div>
            {editing && (
              <Popconfirm
                title="Remove from the roster?"
                okText="Remove"
                onConfirm={remove}
              >
                <Button variant="link-neutral" size="sm">
                  Remove from roster
                </Button>
              </Popconfirm>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="secondary-neutral" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button size="sm" disabled={!ok} loading={busy} onClick={save}>
              {editing ? 'Save' : 'Add owner'}
            </Button>
          </div>
        </div>
      }
    >
      {error && (
        <Alert type="error" showIcon message={error} className="mb-3" />
      )}
      <div className="mb-1 text-sm font-medium">RM</div>
      {editing ? (
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mb-3"
        />
      ) : (
        <>
          <Select
            className="w-full"
            placeholder="Choose an RM"
            value={who ?? undefined}
            onChange={setWho}
            options={available.map((a) => ({ value: a.userId, label: a.name }))}
          />
          <div className="mb-3 mt-1 text-xs text-neutral-500">
            New RMs are added in Masters → Users.
          </div>
        </>
      )}
      <div className="mb-1 text-sm font-medium">Designation</div>
      <Radio.Group
        className="mb-3"
        optionType="button"
        value={level}
        onChange={(e) => setLevel(e.target.value)}
        options={c.levels.map((l) => ({ value: l, label: l }))}
      />
      <div className="mb-1 text-sm font-medium">Regions</div>
      <Checkbox.Group
        value={regions}
        onChange={(v) => setRegions(v as string[])}
        options={c.regions}
      />
      <div className="mt-1 text-xs text-neutral-500">
        Accounts in these regions at this designation come to them in turn.
      </div>
    </Modal>
  );
}

function TestModal({
  c,
  onClose,
  onAssigned,
}: {
  c: RmAllocationConfig;
  onClose: () => void;
  onAssigned: () => void;
}) {
  const { message } = App.useApp();
  const [v, setV] = useState({
    state: 'Maharashtra',
    gwp: 250000 as number | null,
    rev: 200000000 as number | null,
    ins: null as number | null,
    eb: null as number | null,
    hasRm: false,
  });
  const [res, setRes] = useState<RmTestResult | null>(null);
  const [busy, setBusy] = useState(false);
  const check = async (assign: boolean) => {
    setBusy(true);
    try {
      const r = await rmService.test({ ...v, assign });
      setRes(r);
      if (assign && r.assigned) {
        toast.success(
          `Test assigned to ${r.owner?.name} - the next one in this cell goes to the next owner`,
        );
        onAssigned();
      }
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const money = (k: 'gwp' | 'rev' | 'ins' | 'eb', label: string) => (
    <div>
      <div className="mb-1 text-sm font-medium">{label}</div>
      <InputNumber
        className="w-full"
        min={0}
        value={v[k] ?? undefined}
        formatter={(x) => (x ? Number(x).toLocaleString('en-IN') : '')}
        // a cleared field is "not available", never 0 (0 would count as a value and get a level)
        parser={(x) => {
          const digits = String(x ?? '').replace(/[^\d]/g, '');
          return (digits ? Number(digits) : null) as unknown as number;
        }}
        onChange={(x) =>
          setV((s) => ({
            ...s,
            [k]:
              x === null || x === undefined || (x as unknown) === ''
                ? null
                : (x as number),
          }))
        }
      />
    </div>
  );
  return (
    <Modal
      open
      width={680}
      title="Test an Account"
      onCancel={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button
            variant="secondary-neutral"
            size="sm"
            loading={busy}
            onClick={() => check(false)}
          >
            Check
          </Button>
          <Button
            size="sm"
            loading={busy}
            disabled={!res || res.kind !== 'ok'}
            onClick={() => check(true)}
          >
            Assign test
          </Button>
        </div>
      }
    >
      <div className="mb-3 text-sm text-neutral-600">
        Enter what is known about the account. Nothing changes until you press
        Assign test.
      </div>
      <div className="mb-3 grid gap-3 md:grid-cols-2">
        <div>
          <div className="mb-1 text-sm font-medium">State</div>
          <Select
            className="w-full"
            showSearch
            value={v.state}
            onChange={(x) => setV((s) => ({ ...s, state: x }))}
            options={c.states.map((s) => ({ value: s.state, label: s.state }))}
          />
        </div>
        <div>
          <div className="mb-1 text-sm font-medium">
            Account already has an RM
          </div>
          <Radio.Group
            optionType="button"
            value={v.hasRm}
            onChange={(e) => setV((s) => ({ ...s, hasRm: e.target.value }))}
            options={[
              { value: false, label: 'No - first policy' },
              { value: true, label: 'Yes' },
            ]}
          />
        </div>
      </div>
      <div className="mb-3 grid gap-3 md:grid-cols-2">
        {money('gwp', 'Payment premium (GWP) *')}
        {money('rev', 'Net revenue')}
        {money('ins', 'Insurance expense')}
        {money('eb', 'EB expense')}
      </div>
      {res && (
        <div
          className={`rounded-lg border p-3 ${res.kind === 'ok' ? 'border-success-200 bg-success-25' : 'border-warning-300 bg-warning-25'}`}
        >
          {res.kind === 'existing' ? (
            res.message
          ) : res.kind === 'need' ? (
            'Enter the GWP - the payment premium is required.'
          ) : res.kind === 'ok' ? (
            <>
              <div className="text-xs text-neutral-500">Assigned to</div>
              <div className="text-lg-sb">{res.owner?.name}</div>
              <div>
                {res.level && <LevelChip l={res.level} />} {res.region}
                {res.turn && res.turn.of > 1
                  ? ` · ${res.turn.index} of ${res.turn.of} in turn`
                  : ''}
              </div>
            </>
          ) : (
            <>
              <div className="text-xs text-neutral-500">
                {res.kind === 'noregion'
                  ? 'The state is in no region'
                  : 'No owner for'}
              </div>
              <div className="text-lg-sb">
                {res.kind === 'miss' ? `${res.level} · ${res.region}` : v.state}
              </div>
              <div className="text-sm">
                It would go to the Post-sales fallback user
                {res.fallback ? `, ${res.fallback.name}` : ' (not set)'}.
              </div>
            </>
          )}
          {res.rows && (
            <table className="mt-2 w-full text-sm">
              <tbody>
                {res.rows.map((r) => (
                  <tr
                    key={r.param}
                    className={
                      r.has && r.level === res.level ? 'font-semibold' : ''
                    }
                  >
                    <td>{r.label}</td>
                    <td>
                      {r.has ? (
                        inr(r.value || 0)
                      ) : (
                        <span className="text-neutral-400">Not available</span>
                      )}
                    </td>
                    <td className="text-right">
                      {r.level && <LevelChip l={r.level} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </Modal>
  );
}
