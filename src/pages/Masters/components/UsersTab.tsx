import { CopyOutlined } from '@ant-design/icons';
import {
  Alert,
  App,
  Input,
  InputNumber,
  Modal,
  Radio,
  Select,
  Skeleton,
  Table,
} from 'antd';
import { useMemo, useState } from 'react';
import Button from '../../../components/Button';
import { Chip } from '../../../components/Chips';
import { SearchField } from '../../../components/SearchField';
import { useAuth, useMasters } from '../../../context/AuthContext';
import { useApi } from '../../../hooks/useApi';
import userService, {
  CredentialLink,
  FunctionCode,
  UserRow,
  UsersMaster,
} from '../../../services/users';
import { errorMessage, fmtDate, fmtDateTime } from '../../../utils/format';
import {
  MOBILE,
  mobileInputProps,
  mobileRule,
  normalizeMobile,
} from '../../../utils/validation';
import { copyText } from '../../../utils/clipboard';
import { PillSwitch } from '../../Home/HomeTabs';
import { toast } from '../../../components/Toast';

const STATUS: Record<
  UserRow['status'],
  [string, 'green' | 'amber' | 'neutral']
> = {
  ACTIVE: ['Active', 'green'],
  INVITED: ['Invite sent', 'amber'],
  INACTIVE: ['Inactive', 'neutral'],
};

/**
 * Users (prototype v75.23 · feedback #1). Everyone who signs in is added here. Each person has a function,
 * a role and who they report to; they see their own work and everyone below them, and an overdue task
 * escalates to the person they report to. The Administrator never sees a password: adding someone gives a
 * one-time link they set their own password with.
 */
export default function UsersTab() {
  const { user } = useAuth();
  const { message } = App.useApp();
  const api = useApi(() => userService.list(), []);
  const [filter, setFilter] = useState<string>('all');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<UserRow | 'new' | null>(null);
  const [link, setLink] = useState<(CredentialLink & { name: string }) | null>(
    null,
  );
  const d = api.data;
  const rows = useMemo(() => {
    if (!d) return [];
    const order = d.functions.map((f) => f.code as string);
    return d.users
      .filter((u) =>
        filter === 'all'
          ? u.status !== 'INACTIVE'
          : filter === 'off'
            ? u.status === 'INACTIVE'
            : u.functionCode === filter && u.status !== 'INACTIVE',
      )
      .filter(
        (u) =>
          !q || `${u.name} ${u.email}`.toLowerCase().includes(q.toLowerCase()),
      )
      .sort(
        (a, b) =>
          order.indexOf(a.functionCode) - order.indexOf(b.functionCode) ||
          (a.level === 'MANAGER' ? 0 : 1) - (b.level === 'MANAGER' ? 0 : 1) ||
          a.name.localeCompare(b.name),
      );
  }, [d, filter, q]);
  if (user?.role !== 'ADMIN')
    return (
      <Alert type="info" message="Only the Administrator manages users." />
    );
  if (!d) return <Skeleton active />;

  const reissue = async (u: UserRow) => {
    try {
      const l = await userService.reissueLink(u.id);
      setLink({ ...l, name: u.name });
      api.reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  const count = (code: string) =>
    d.users.filter((u) => u.functionCode === code && u.status !== 'INACTIVE')
      .length;

  return (
    // the Users section, open under Masters' tabs: the note, the search (full width), the function chips (the
    // second level, so chips, on the right) with Add user, then the table
    <div className="flex flex-col gap-3">
      <div className="text-sm text-neutral-600">
        Everyone who signs in. Each person has a function, a role and who they
        report to. They see their own work and everyone below them; an overdue
        task escalates to the person they report to. You never see a password -
        a new user gets a one-time link to set their own.
      </div>
      <SearchField live placeholder="Search name or email" onSearch={setQ} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
          <PillSwitch
            label="Function"
            value={filter}
            onChange={setFilter}
            options={[
              {
                value: 'all',
                label: `All(${d.users.filter((u) => u.status !== 'INACTIVE').length})`,
              },
              ...d.functions.map((f) => ({
                value: f.code as string,
                label: `${f.label}(${count(f.code)})`,
              })),
              {
                value: 'off',
                label: `Inactive(${d.users.filter((u) => u.status === 'INACTIVE').length})`,
              },
            ]}
          />
          <Button size="sm" onClick={() => setEditing('new')}>
            Add user
          </Button>
        </div>
      </div>
      <Table<UserRow>
        className="line-table-wrap"
        rowKey="id"
        size="middle"
        loading={api.loading}
        pagination={rows.length > 25 ? { pageSize: 25 } : false}
        dataSource={rows}
        rowClassName={(u) => (u.status === 'INACTIVE' ? 'opacity-60' : '')}
        columns={[
          {
            title: 'Name',
            render: (_, u) => (
              <div>
                <div className="font-medium">{u.name}</div>
                <div className="text-xs text-neutral-500">
                  {[u.email, u.phone].filter(Boolean).join(' · ')}
                </div>
              </div>
            ),
          },
          {
            title: 'Function',
            render: (_, u) =>
              u.functionLabel +
              (u.productCategory ? ` · ${u.productCategory}` : ''),
          },
          {
            title: 'Role',
            render: (_, u) => (
              <span>
                {u.level === 'MANAGER' ? 'Manager' : 'Executive'}
                {u.level !== 'MANAGER' && u.teamSize > 0 && (
                  <span className="text-xs text-neutral-500"> · team lead</span>
                )}
              </span>
            ),
          },
          {
            title: 'Reports to',
            render: (_, u) =>
              u.reportsToName || <span className="text-neutral-400">-</span>,
          },
          {
            title: 'Team',
            align: 'right',
            render: (_, u) =>
              u.teamSize || <span className="text-neutral-400">-</span>,
          },
          {
            title: 'Status',
            render: (_, u) => (
              <div>
                <Chip tone={STATUS[u.status][1]}>{STATUS[u.status][0]}</Chip>
                <div className="text-xs text-neutral-500">
                  {u.status === 'INVITED'
                    ? `invited ${fmtDate(u.invitedAt)}`
                    : u.status === 'INACTIVE'
                      ? `since ${fmtDate(u.deactivatedAt)}`
                      : ''}
                </div>
              </div>
            ),
          },
          {
            title: 'Sign-ins',
            align: 'right',
            render: (_, u) =>
              u.signIns ? (
                <div>
                  <div>{u.signIns}</div>
                  <div className="text-xs text-neutral-500">
                    last {fmtDateTime(u.lastSignInAt)}
                  </div>
                </div>
              ) : (
                <span className="text-neutral-400">-</span>
              ),
          },
          {
            title: '',
            align: 'right',
            render: (_, u) => (
              <div className="flex justify-end gap-1">
                <Button
                  size="sm"
                  variant="secondary-neutral"
                  onClick={() => setEditing(u)}
                >
                  Edit
                </Button>
                {u.status !== 'INACTIVE' && (
                  <Button
                    size="sm"
                    variant="link-neutral"
                    onClick={() => reissue(u)}
                  >
                    {u.status === 'INVITED'
                      ? 'New invite link'
                      : 'Reset password'}
                  </Button>
                )}
              </div>
            ),
          },
        ]}
      />
      <div className="rounded-lg border border-neutral-200 p-3 text-xs text-neutral-600">
        “Team” counts everyone below the person, at any depth - they see all of
        it. Lead assignment, RM allocation and the ABM pool pick from these
        users; a new ABM executive joins the ABM pool. Deactivating someone
        stops their sign-in, takes them out of every rotation and fallback, and
        moves the people who reported to them up to their manager.
      </div>

      {editing && (
        <UserModal
          master={d}
          editing={editing}
          onClose={() => setEditing(null)}
          onSaved={(next, msg, newLink) => {
            api.setData(next);
            setEditing(null);
            toast.success(msg);
            if (newLink) setLink(newLink);
          }}
        />
      )}
      {link && <LinkModal link={link} onClose={() => setLink(null)} />}
    </div>
  );
}

function UserModal({
  master,
  editing,
  onClose,
  onSaved,
}: {
  master: UsersMaster;
  editing: UserRow | 'new';
  onClose: () => void;
  onSaved: (
    next: UsersMaster,
    msg: string,
    link?: CredentialLink & { name: string },
  ) => void;
}) {
  const m = useMasters();
  const u = editing === 'new' ? null : editing;
  const [name, setName] = useState(u?.name || '');
  const [email, setEmail] = useState(u?.email || '');
  const [phone, setPhone] = useState(u?.phone || '');
  const [fn, setFn] = useState<FunctionCode>(u?.functionCode || 'SALES');
  const [level, setLevel] = useState<'EXEC' | 'MANAGER'>(u?.level || 'EXEC');
  const [category, setCategory] = useState<string | null>(
    u?.productCategory || null,
  );
  const [reportsTo, setReportsTo] = useState<number | null>(
    u?.reportsToId ?? null,
  );
  const [active, setActive] = useState(u ? u.status !== 'INACTIVE' : true);
  const [partnerId, setPartnerId] = useState<number | null>(u?.vaatunPartnerId ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const categories = [...new Set(m.products.map((p) => p.category))];
  const options = master.users
    .filter((x) => x.status !== 'INACTIVE' && x.id !== u?.id)
    .sort(
      (a, b) =>
        (a.functionCode === fn ? 0 : 1) - (b.functionCode === fn ? 0 : 1) ||
        (a.level === 'MANAGER' ? 0 : 1) - (b.level === 'MANAGER' ? 0 : 1) ||
        a.name.localeCompare(b.name),
    )
    .map((x) => ({
      value: x.id,
      label: `${x.name} · ${x.functionLabel} ${x.level === 'MANAGER' ? 'manager' : 'executive'}`,
    }));
  const manager = master.users.find((x) => x.id === reportsTo);
  const deactivating = !!u && u.status !== 'INACTIVE' && !active;
  const reportees = u
    ? master.users.filter(
        (x) => x.reportsToId === u.id && x.status !== 'INACTIVE',
      )
    : [];
  const ok = name.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const save = async () => {
    setBusy(true);
    setError(null);
    const body = {
      name,
      email,
      phone: phone || undefined,
      functionCode: fn,
      level,
      productCategory: fn === 'SALES' ? category : null,
      reportsToId: reportsTo,
      active,
    };
    try {
      if (u) {
        if ((u.vaatunPartnerId ?? null) !== partnerId) await userService.setVaatunPartner(u.id, partnerId);
        const r = await userService.update(u.id, body);
        onSaved(
          r.list,
          deactivating
            ? `${name} is inactive${r.movedReportees.length ? ` · ${r.movedReportees.join(', ')} now report to ${manager?.name || 'nobody'}` : ''}`
            : 'Saved',
        );
      } else {
        const r = await userService.create(body);
        onSaved(r.list, `${name} added`, {
          ...r.invite,
          purpose: 'INVITE',
          name,
        });
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      width={680}
      title={u ? 'Edit user' : 'Add user'}
      okText={u ? 'Save' : 'Add and create the invite link'}
      okButtonProps={{ disabled: !ok }}
      confirmLoading={busy}
      onOk={save}
      onCancel={onClose}
    >
      {error && (
        <Alert type="error" showIcon message={error} className="mb-3" />
      )}
      <div className="grid gap-x-3 md:grid-cols-2">
        <div className="mb-3">
          <div className="mb-1 text-sm font-medium">Full name</div>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Pranay Kulkarni"
          />
        </div>
        <div className="mb-3">
          <div className="mb-1 text-sm font-medium">Work email</div>
          <Input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@bimakavach.com"
          />
          <div className="mt-1 text-xs text-neutral-500">How they sign in.</div>
        </div>
        <div className="mb-3">
          <div className="mb-1 text-sm font-medium">Mobile - optional</div>
          <Input
            {...mobileInputProps}
            value={phone}
            onChange={(e) => setPhone(normalizeMobile(e.target.value))}
            status={phone && !MOBILE.test(phone) ? 'error' : undefined}
          />
          {phone && !MOBILE.test(phone) && (
            <div className="mt-1 text-xs text-error-600">
              {mobileRule.message}
            </div>
          )}
        </div>
        <div className="mb-3">
          <div className="mb-1 text-sm font-medium">Function</div>
          {u ? (
            <Input disabled value={u.functionLabel} />
          ) : (
            <Select
              className="w-full"
              value={fn}
              onChange={setFn}
              options={master.functions.map((f) => ({
                value: f.code,
                label: f.label,
              }))}
            />
          )}
          <div className="mt-1 text-xs text-neutral-500">
            {u
              ? 'Set when the user is added - their records belong to it.'
              : fn === 'PAYMENT_DESK'
                ? 'Payment Ops: sends clients the payment details and answers the owners.'
                : fn === 'POST_PAYMENT_DESK'
                  ? 'Uploads the policy copy once the payment is in.'
                  : fn === 'ALL_PAYMENT_DESKS'
                    ? 'Runs both the Payment desk and the Post-payment desk.'
                    : 'Pre-sales is the ABM team; Post-sales is the RMs.'}
          </div>
        </div>
      </div>
      <div className="grid gap-x-3 md:grid-cols-2">
        <div className="mb-3">
          <div className="mb-1 text-sm font-medium">Role</div>
          <Radio.Group
            optionType="button"
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            options={[
              { value: 'EXEC', label: 'Executive' },
              { value: 'MANAGER', label: 'Manager' },
            ]}
          />
          <div className="mt-1 text-xs text-neutral-500">
            {level === 'MANAGER'
              ? 'Sees and works their team; their team’s overdue tasks escalate to them.'
              : 'Works their own records.'}
          </div>
        </div>
        <div className="mb-3">
          <div className="mb-1 text-sm font-medium">Reports to</div>
          <Select
            className="w-full"
            showSearch
            optionFilterProp="label"
            allowClear
            placeholder="Nobody (top of the line)"
            value={reportsTo ?? undefined}
            onChange={(v) => setReportsTo(v ?? null)}
            options={options}
          />
          <div className="mt-1 text-xs text-neutral-500">
            {manager
              ? `Their tasks escalate to ${manager.name}.`
              : 'Nobody above them - their tasks do not escalate.'}
          </div>
        </div>
      </div>
      {fn === 'SALES' && (
        <div className="mb-3">
          <div className="mb-1 text-sm font-medium">
            Product category - optional
          </div>
          <Select
            className="w-full max-w-sm"
            allowClear
            value={category ?? undefined}
            onChange={(v) => setCategory(v ?? null)}
            options={categories.map((c) => ({ value: c, label: c }))}
          />
          <div className="mt-1 text-xs text-neutral-500">
            Add them to a Lead assignment group to give them website leads.
          </div>
        </div>
      )}
      {u && (
        <div className="mb-3">
          <div className="mb-1 text-sm font-medium">Vaatun partner id</div>
          <InputNumber
            className="w-48"
            min={1}
            precision={0}
            value={partnerId}
            onChange={(v) => setPartnerId(v ?? null)}
          />
          <div className="mt-1 text-xs text-neutral-500">
            Their id in Vaatun, for Booked by / Booked under / Business credit on the Draft policies BimaSetu creates
            (Masters → Vaatun). Left empty, BimaSetu finds it in Vaatun by their email.
          </div>
        </div>
      )}
      {u && (
        <div className="mb-3">
          <div className="mb-1 text-sm font-medium">Status</div>
          <Radio.Group
            optionType="button"
            value={active}
            onChange={(e) => setActive(e.target.value)}
            options={[
              { value: true, label: 'Active' },
              { value: false, label: 'Inactive' },
            ]}
          />
        </div>
      )}
      {deactivating ? (
        <Alert
          type="warning"
          showIcon
          message={`Deactivating ${u!.name}`}
          description={`They can no longer sign in, and leave every rotation (lead assignment, RM allocation, the ABM pool) and any fallback.${reportees.length ? ` ${reportees.map((x) => x.name).join(', ')} will report to ${manager?.name || 'nobody'} instead.` : ''} They still hold ${u!.openOpportunities} open ${u!.openOpportunities === 1 ? 'opportunity' : 'opportunities'} - reassign those from the team view.`}
        />
      ) : (
        !u && (
          <Alert
            type="info"
            showIcon
            message="Credentials"
            description="Adding creates a one-time link (valid 72 hours) for them to set their own password. You copy it and send it to them; until they use it they show as “Invite sent”."
          />
        )
      )}
    </Modal>
  );
}

function LinkModal({
  link,
  onClose,
}: {
  link: CredentialLink & { name: string };
  onClose: () => void;
}) {
  const { message } = App.useApp();
  const url = `${window.location.origin}${link.path}`;
  return (
    <Modal
      open
      title={
        link.purpose === 'RESET'
          ? `Password reset link · ${link.name}`
          : `Invite link · ${link.name}`
      }
      onCancel={onClose}
      footer={<Button onClick={onClose}>Done</Button>}
    >
      <div className="mb-2 text-sm text-neutral-600">
        Send this link to {link.name}. It works once, until{' '}
        {fmtDateTime(link.expiresAt)}, and lets them set their own password
        {link.purpose === 'RESET'
          ? ' - any session they have open signs out when they do'
          : ''}
        . It is shown only now.
      </div>
      <div className="flex gap-2">
        <Input readOnly value={url} className="font-mono" />
        <Button
          variant="secondary-neutral"
          onClick={async () =>
            (await copyText(url))
              ? toast.success('Link copied')
              : toast.error('Could not copy. Select the link and copy it.')
          }
        >
          <CopyOutlined /> Copy link
        </Button>
      </div>
      <Alert
        className="mt-3"
        type="warning"
        showIcon
        message="Email delivery is not wired in yet, so the link is shared by hand. Anyone holding it can set the password - send it only to them."
      />
    </Modal>
  );
}
