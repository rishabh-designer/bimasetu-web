import { Alert, App, Checkbox, Drawer, Form, Input, InputNumber, Modal, Select, Skeleton } from 'antd';
import { useCallback, useEffect, useState } from 'react';
import Button from '../../components/Button';
import { Chip } from '../../components/Chips';
import PageHeader from '../../components/PageHeader';
import { SearchField } from '../../components/SearchField';
import { useAuth } from '../../context/AuthContext';
import placementService, {
  InsurerContact,
  InsurerDetail,
  InsurerRow,
  PlacementProducts,
  PlacementSla,
  PlacementTemplate,
} from '../../services/placement';
import { errorMessage, fmtDateTime } from '../../utils/format';
import HomeTabs from '../Home/HomeTabs';
import { APPETITE_LABEL, LOB_LABEL, Panel, PLACEMENT_GROUPS, SCENARIO_LABEL, STATUS_LABEL } from './common';
import { toast } from '../../components/Toast';
import { FieldTextarea } from '../../components/FieldInput';

const th = 'px-3 py-2 text-left text-xs font-medium text-neutral-500';
const td = 'px-3 py-2 align-top';
const tr = 'border-0 border-t border-solid border-neutral-100';

const MASTER_TABS = [
  { key: 'insurers', label: 'Insurers' },
  { key: 'products', label: 'Products and Assignment' },
  { key: 'sla', label: 'SLA and Quote Targets' },
  { key: 'templates', label: 'Insurer Mail Templates' },
];

/**
 * The Placement masters (design: Masters): insurers (status, broking code, branches, contacts, appetite), products
 * (timing LOB, placement group, who gets the cases), the SLA master and quote matrix, and the insurer mail templates.
 * The whole desk reads them; the Placement Head and the Administrator edit them.
 */
export default function PlacementMastersPage() {
  const { user } = useAuth();
  const canEdit = !!user && ['ADMIN', 'PLACEMENT_HEAD'].includes(user.role);
  const [tab, setTab] = useState('insurers');
  // a tab, once opened, stays mounted (hidden when another is picked), so unsaved SLA edits and a search survive a
  // look at another tab
  const [seen, setSeen] = useState<string[]>(['insurers']);
  const pick = (k: string) => {
    setTab(k);
    setSeen((s) => (s.includes(k) ? s : [...s, k]));
  };
  const content: Record<string, React.ReactNode> = {
    insurers: <InsurersTab canEdit={canEdit} />,
    products: <ProductsTab canEdit={canEdit} />,
    sla: <SlaTab canEdit={canEdit} />,
    templates: <TemplatesTab canEdit={canEdit} />,
  };
  return (
    <>
      <PageHeader
        title="Placement Masters"
        subtitle={canEdit ? 'Every change is logged' : 'Read only: the Placement Head edits these'}
      />
      {/* the masters as tabs, on the right as on Home; each master under them in an open stack, unboxed */}
      <HomeTabs value={tab} onChange={pick} tabs={MASTER_TABS}>
        {MASTER_TABS.filter((t) => seen.includes(t.key)).map((t) => (
          <section key={t.key} className={tab === t.key ? 'flex flex-col gap-3 px-3 py-6' : 'hidden'}>
            {content[t.key]}
          </section>
        ))}
      </HomeTabs>
    </>
  );
}

// ------------------------------------------------------------------ insurers

function InsurersTab({ canEdit }: { canEdit: boolean }) {
  const [rows, setRows] = useState<InsurerRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [q, setQ] = useState('');
  const load = useCallback(() => {
    placementService.insurers().then(setRows).catch((e) => setError(errorMessage(e)));
  }, []);
  useEffect(load, [load]);
  if (error) return <Alert type="error" showIcon message={error} />;
  if (!rows) return <Skeleton active />;
  const shown = rows.filter((r) => !q || r.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <SearchField placeholder="Find an insurer" live onSearch={setQ} />
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className={th}>Insurer</th>
              <th className={th}>Placement</th>
              <th className={th}>Broking code</th>
              <th className={th}>Branches</th>
              <th className={th}>Contacts</th>
              <th className={th}>Products with appetite</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} className={`${tr} cursor-pointer hover:bg-neutral-50`} onClick={() => setOpen(r.id)}>
                <td className={td}>
                  <span className="text-primary-400">{r.name}</span>
                  {!r.active && <div className="text-xs text-neutral-400">Not active in BimaSetu</div>}
                </td>
                <td className={td}>
                  <Chip tone={r.placementStatus === 'ACTIVE' ? 'green' : r.placementStatus === 'DO_NOT_FLOAT' ? 'red' : 'neutral'}>
                    {STATUS_LABEL[r.placementStatus]}
                  </Chip>
                </td>
                <td className={td}>{r.brokingCode || '-'}</td>
                <td className={td}>{r.branches}</td>
                <td className={td}>{r.contacts}</td>
                <td className={td}>{r.products}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <InsurerDrawer id={open} canEdit={canEdit} onClose={() => setOpen(null)} onSaved={load} />
    </>
  );
}

function InsurerDrawer({ id, canEdit, onClose, onSaved }: { id: number | null; canEdit: boolean; onClose: () => void; onSaved: () => void }) {
  const { message } = App.useApp();
  const [d, setD] = useState<InsurerDetail | null>(null);
  const [contact, setContact] = useState<Partial<InsurerContact> | null>(null);
  const [branch, setBranch] = useState<{ id?: number; name?: string; city?: string | null; active?: boolean } | null>(null);

  useEffect(() => {
    setD(null);
    if (id) placementService.insurer(id).then(setD).catch((e) => toast.error(errorMessage(e)));
  }, [id, message]);

  // Product groups served by each branch, from its active contacts (the masters workbook derives them the same way).
  const groupsOf = (branchId: number) =>
    PLACEMENT_GROUPS.filter((g) => d?.contacts.some((c) => c.active && c.branchId === branchId && c.productGroup === g));

  const save = async (work: () => Promise<InsurerDetail>, ok: string) => {
    try {
      setD(await work());
      onSaved();
      toast.success(ok);
      return true;
    } catch (e) {
      toast.error(errorMessage(e));
      return false;
    }
  };

  return (
    <Drawer open={!!id} onClose={onClose} width={760} title={d?.name || 'Insurer'} destroyOnHidden>
      {!d ? (
        <Skeleton active />
      ) : (
        <div className="flex flex-col gap-4">
          <Panel title="Placement">
            <Form
              key={`${d.id}-${d.placementStatus}-${d.brokingCode || ''}-${d.note || ''}`}
              initialValues={{ placementStatus: d.placementStatus, brokingCode: d.brokingCode, note: d.note }}
              layout="vertical"
              disabled={!canEdit}
              onFinish={(v) => save(() => placementService.saveInsurer(d.id, v), 'Saved')}>
              <div className="grid grid-cols-2 gap-3">
                <Form.Item name="placementStatus" label="Status">
                  <Select options={Object.keys(STATUS_LABEL).map((k) => ({ value: k, label: STATUS_LABEL[k] }))} />
                </Form.Item>
                <Form.Item name="brokingCode" label="Broking code">
                  <Input maxLength={40} />
                </Form.Item>
              </div>
              <Form.Item name="note" label="Note (required for Do not float)">
                <FieldTextarea minRows={2} maxLength={500} />
              </Form.Item>
              {canEdit && (
                <Button size="sm" type="submit">
                  Save
                </Button>
              )}
            </Form>
          </Panel>

          <Panel
            title="Branches"
            extra={canEdit && <Button size="sm" variant="secondary-neutral" onClick={() => setBranch({ active: true })}>Add branch</Button>}
          >
            {!d.branches.length ? (
              <div className="text-sm text-neutral-500">No branches. Contacts can sit on the insurer as a whole.</div>
            ) : (
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr>
                    <th className={th}>Branch</th>
                    <th className={th}>City</th>
                    <th className={th}>Product groups</th>
                    <th className={th}>Status</th>
                    <th className={th} />
                  </tr>
                </thead>
                <tbody>
                  {d.branches.map((b) => (
                    <tr key={b.id} className={tr}>
                      <td className={td}>{b.name}</td>
                      <td className={td}>{b.city || '-'}</td>
                      <td className={td}>{groupsOf(b.id).join(', ') || <span className="text-neutral-400">No contacts</span>}</td>
                      <td className={td}>{b.active ? <Chip tone="green">Active</Chip> : <Chip>Inactive</Chip>}</td>
                      <td className={`${td} text-right`}>
                        {canEdit && (
                          <Button size="sm" variant="link-neutral" onClick={() => setBranch(b)}>
                            Edit
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>

          <Panel
            title="Contacts"
            extra={canEdit && <Button size="sm" variant="secondary-neutral" onClick={() => setContact({ active: true, cc: false })}>Add contact</Button>}
          >
            {!d.contacts.length ? (
              <div className="text-sm text-neutral-500">No contacts yet: placement cannot mail this insurer.</div>
            ) : (
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr>
                    <th className={th}>Contact</th>
                    <th className={th}>Group</th>
                    <th className={th}>Branch</th>
                    <th className={th} />
                  </tr>
                </thead>
                <tbody>
                  {d.contacts.map((c) => (
                    <tr key={c.id} className={tr}>
                      <td className={td}>
                        {c.name || <span className="text-neutral-400">No name</span>} {c.cc && <Chip>CC</Chip>}
                        {!c.active && <Chip>Inactive</Chip>}
                        <div className="text-xs text-neutral-500">
                          {c.email}
                          {c.phone ? ` · ${c.phone}` : ''}
                        </div>
                      </td>
                      <td className={td}>{c.productGroup || 'Any'}</td>
                      <td className={td}>{d.branches.find((b) => b.id === c.branchId)?.name || 'Whole insurer'}</td>
                      <td className={`${td} text-right`}>
                        {canEdit && (
                          <Button size="sm" variant="link-neutral" onClick={() => setContact(c)}>
                            Edit
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>

          <AppetitePanel d={d} canEdit={canEdit} onSave={(cells) => save(() => placementService.saveAppetite(d.id, cells), 'Appetite saved')} />

          <Panel title="Change Log">
            {!d.log.length ? (
              <div className="text-sm text-neutral-500">No changes yet.</div>
            ) : (
              d.log.slice(0, 15).map((l, i) => (
                <div key={i} className="text-xs text-neutral-600">
                  {fmtDateTime(l.at)} · {l.by || 'Import'} · {l.action.replace(/^PLACEMENT_/, '').replace(/_/g, ' ').toLowerCase()}
                </div>
              ))
            )}
          </Panel>
        </div>
      )}

      <Modal
        open={!!branch}
        title={branch?.id ? 'Edit branch' : 'Add branch'}
        onCancel={() => setBranch(null)}
        destroyOnHidden
        footer={null}
      >
        <Form
          layout="vertical"
          initialValues={branch || {}}
          onFinish={async (v) => {
            if (d && (await save(() => placementService.saveBranch(d.id, { ...v, id: branch?.id }), 'Branch saved'))) setBranch(null);
          }}
        >
          <Form.Item name="name" label="Branch" rules={[{ required: true }]}>
            <Input maxLength={120} />
          </Form.Item>
          <Form.Item name="city" label="City">
            <Input maxLength={80} />
          </Form.Item>
          <Form.Item name="active" valuePropName="checked">
            <Checkbox>Active</Checkbox>
          </Form.Item>
          <Button type="submit">Save</Button>
        </Form>
      </Modal>

      <Modal
        open={!!contact}
        title={contact?.id ? 'Edit contact' : 'Add contact'}
        onCancel={() => setContact(null)}
        destroyOnHidden
        footer={null}
      >
        <Form
          layout="vertical"
          initialValues={contact || {}}
          onFinish={async (v) => {
            if (d && (await save(() => placementService.saveContact(d.id, { ...v, id: contact?.id }), 'Contact saved'))) setContact(null);
          }}
        >
          <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email' }]}>
            <Input maxLength={160} />
          </Form.Item>
          <div className="grid grid-cols-2 gap-3">
            <Form.Item name="name" label="Name (optional)">
              <Input maxLength={120} />
            </Form.Item>
            <Form.Item name="designation" label="Designation">
              <Input maxLength={80} />
            </Form.Item>
            <Form.Item name="phone" label="Phone">
              <Input maxLength={20} />
            </Form.Item>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Form.Item name="branchId" label="Branch">
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                popupMatchSelectWidth={false}
                placeholder="Whole insurer"
                options={(d?.branches || []).map((b) => ({
                  value: b.id,
                  label: [b.name, b.city, groupsOf(b.id).join(', ')].filter(Boolean).join(' · '),
                }))}
              />
            </Form.Item>
            <Form.Item name="productGroup" label="Product group">
              <Select allowClear placeholder="Any" options={PLACEMENT_GROUPS.map((g) => ({ value: g, label: g }))} />
            </Form.Item>
          </div>
          <div className="flex gap-6">
            <Form.Item name="cc" valuePropName="checked">
              <Checkbox>Copy (CC) on mail to this branch and group</Checkbox>
            </Form.Item>
            <Form.Item name="active" valuePropName="checked">
              <Checkbox>Active</Checkbox>
            </Form.Item>
          </div>
          <Button type="submit">Save</Button>
        </Form>
      </Modal>
    </Drawer>
  );
}

function AppetitePanel({
  d,
  canEdit,
  onSave,
}: {
  d: InsurerDetail;
  canEdit: boolean;
  onSave: (cells: { productId: number; appetite: string | null }[]) => Promise<boolean>;
}) {
  const [cells, setCells] = useState<Record<number, string | null>>({});
  useEffect(() => setCells({}), [d]);
  const changed = Object.keys(cells).length > 0;
  return (
    <Panel
      title="Appetite"
      extra={
        canEdit &&
        changed && (
          <Button
            size="sm"
            onClick={() => onSave(Object.entries(cells).map(([productId, appetite]) => ({ productId: Number(productId), appetite })))}
          >
            Save appetite
          </Button>
        )
      }
    >
      <div className="mb-2 text-xs text-neutral-500">Shown at insurer selection. It never blocks a float.</div>
      <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
        {d.appetite.map((a) => {
          const v = a.productId in cells ? cells[a.productId] : a.appetite;
          return (
            <div key={a.productId} className="flex items-center justify-between gap-2 border-0 border-t border-solid border-neutral-100 py-1.5 text-sm">
              <span>{a.product}</span>
              <Select
                size="small"
                className="w-28"
                disabled={!canEdit}
                allowClear
                placeholder="Not set"
                value={v ?? undefined}
                onChange={(nv) => setCells({ ...cells, [a.productId]: nv ?? null })}
                options={Object.keys(APPETITE_LABEL).map((k) => ({ value: k, label: APPETITE_LABEL[k] }))}
              />
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

// ------------------------------------------------------------------ products

function ProductsTab({ canEdit }: { canEdit: boolean }) {
  const { message } = App.useApp();
  const [data, setData] = useState<PlacementProducts | null>(null);
  useEffect(() => {
    placementService.products().then(setData).catch((e) => toast.error(errorMessage(e)));
  }, [message]);
  if (!data) return <Skeleton active />;
  const save = async (id: number, body: Record<string, unknown>) => {
    try {
      setData(await placementService.saveProduct(id, body));
      toast.success('Saved');
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  return (
    <>
      <div className="text-sm text-neutral-600">
        A product's cases go to its placement executive; with none set they go to the Placement Head.
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className={th}>Product</th>
              <th className={th}>Timing LOB (quote target)</th>
              <th className={th}>Placement group (contacts)</th>
              <th className={th}>Placement executive</th>
            </tr>
          </thead>
          <tbody>
            {data.products.map((p) => (
              <tr key={p.id} className={tr}>
                <td className={td}>
                  {p.name}
                  <div className="text-xs text-neutral-500">{p.category}</div>
                </td>
                <td className={td}>
                  <Select
                    size="small"
                    className="w-44"
                    disabled={!canEdit}
                    allowClear
                    placeholder="Not set"
                    value={p.timingLob ?? undefined}
                    onChange={(v) => save(p.id, { timingLob: v ?? null })}
                    options={data.timingLobs.map((l) => ({ value: l, label: LOB_LABEL[l] || l }))}
                  />
                </td>
                <td className={td}>
                  <Select
                    size="small"
                    className="w-32"
                    disabled={!canEdit}
                    allowClear
                    placeholder="Not set"
                    value={p.placementGroup ?? undefined}
                    onChange={(v) => save(p.id, { placementGroup: v ?? null })}
                    options={PLACEMENT_GROUPS.map((g) => ({ value: g, label: g }))}
                  />
                </td>
                <td className={td}>
                  <Select
                    size="small"
                    className="w-52"
                    disabled={!canEdit}
                    allowClear
                    placeholder="The Placement Head"
                    popupMatchSelectWidth={false}
                    value={p.executiveId ?? undefined}
                    onChange={(v) => save(p.id, { executiveId: v ?? null })}
                    options={data.people.map((u) => ({ value: u.id, label: u.head ? `${u.name} (Head)` : u.name }))}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ SLA

function SlaTab({ canEdit }: { canEdit: boolean }) {
  const { message } = App.useApp();
  const [data, setData] = useState<PlacementSla | null>(null);
  const [edits, setEdits] = useState<{ defs: Record<string, number>; targets: Record<string, number>; settings: Record<string, string> }>({
    defs: {},
    targets: {},
    settings: {},
  });
  useEffect(() => {
    placementService.sla().then(setData).catch((e) => toast.error(errorMessage(e)));
  }, [message]);
  if (!data) return <Skeleton active />;
  const lobs = [...new Set(data.quoteTargets.map((t) => t.timingLob))];
  const changed = Object.keys(edits.defs).length + Object.keys(edits.targets).length + Object.keys(edits.settings).length > 0;
  const save = async () => {
    try {
      const d = await placementService.saveSla({
        definitions: Object.entries(edits.defs).map(([id, targetMins]) => ({ id, targetMins })),
        quoteTargets: Object.entries(edits.targets).map(([k, businessDays]) => {
          const [timingLob, scenario] = k.split('|');
          return { timingLob, scenario, businessDays };
        }),
        settings: Object.entries(edits.settings).map(([key, value]) => ({ key, value })),
      });
      setData(d);
      setEdits({ defs: {}, targets: {}, settings: {} });
      toast.success('Saved. New targets apply to clocks that start from now.');
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  return (
    <div className="flex flex-col gap-4">
      {canEdit && changed && (
        <div>
          <Button size="sm" onClick={save}>
            Save changes
          </Button>
        </div>
      )}
      <Panel title="SLA Master (Business Minutes)">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className={th}>SLA</th>
              <th className={th}>Touchpoint</th>
              <th className={th}>Owner</th>
              <th className={th}>Type</th>
              <th className={th}>Target</th>
            </tr>
          </thead>
          <tbody>
            {data.definitions.map((d) => (
              <tr key={d.id} className={tr}>
                <td className={td}>{d.id}</td>
                <td className={td}>
                  {d.touchpoint}
                  {d.targetText && <div className="text-xs text-neutral-500">{d.targetText}</div>}
                </td>
                <td className={td}>{d.owner}</td>
                <td className={td}>
                  {d.ownerType === 'INTERNAL' ? <Chip tone="amber">Internal: breaches</Chip> : <Chip>External: shows only</Chip>}
                </td>
                <td className={td}>
                  <InputNumber
                    size="small"
                    min={1}
                    max={100000}
                    disabled={!canEdit}
                    value={edits.defs[d.id] ?? d.targetMins}
                    onChange={(v) => v && setEdits({ ...edits, defs: { ...edits.defs, [d.id]: Number(v) } })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
      <Panel title="SLA-06 Quote Collection (Business Days)">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className={th}>Timing LOB</th>
              {Object.keys(SCENARIO_LABEL).map((s) => (
                <th key={s} className={th}>
                  {SCENARIO_LABEL[s]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lobs.map((l) => (
              <tr key={l} className={tr}>
                <td className={td}>{LOB_LABEL[l] || l}</td>
                {Object.keys(SCENARIO_LABEL).map((s) => {
                  const k = `${l}|${s}`;
                  const t = data.quoteTargets.find((x) => x.timingLob === l && x.scenario === s);
                  return (
                    <td key={s} className={td}>
                      <InputNumber
                        size="small"
                        min={1}
                        max={60}
                        disabled={!canEdit}
                        value={edits.targets[k] ?? t?.businessDays}
                        onChange={(v) => v && setEdits({ ...edits, targets: { ...edits.targets, [k]: Number(v) } })}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
      <Panel title="Reminders and Follow-Ups">
        <table className="w-full border-collapse text-sm">
          <tbody>
            {data.settings.map((s) => (
              <tr key={s.key} className={tr}>
                <td className={td}>
                  {s.description}
                  <div className="text-xs text-neutral-500">{s.unit}</div>
                </td>
                <td className={td}>
                  <Input
                    size="small"
                    className="w-28"
                    disabled={!canEdit}
                    value={edits.settings[s.key] ?? s.value}
                    onChange={(e) => setEdits({ ...edits, settings: { ...edits.settings, [s.key]: e.target.value } })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </div>
  );
}

// ------------------------------------------------------------------ templates

function TemplatesTab({ canEdit }: { canEdit: boolean }) {
  const { message } = App.useApp();
  const [rows, setRows] = useState<PlacementTemplate[] | null>(null);
  const [editing, setEditing] = useState<Partial<PlacementTemplate> | null>(null);
  useEffect(() => {
    placementService.templates().then(setRows).catch((e) => toast.error(errorMessage(e)));
  }, [message]);
  if (!rows) return <Skeleton active />;
  return (
    <>
      <div className="flex items-center justify-between">
        <div className="text-sm text-neutral-600">
          The mail placement sends insurers: the float (INS-T01) and the follow-up ladder (INS-T02 to INS-T04).
        </div>
        {canEdit && (
          <Button size="sm" variant="secondary-neutral" onClick={() => setEditing({})}>
            Add template
          </Button>
        )}
      </div>
      {!rows.length ? (
        <div className="text-sm text-neutral-500">No templates yet.</div>
      ) : (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className={th}>Key</th>
              <th className={th}>Name · subject</th>
              <th className={th}>Last changed</th>
              <th className={th} />
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.key} className={tr}>
                <td className={td}>{t.key}</td>
                <td className={td}>
                  {t.name}
                  <div className="text-xs text-neutral-500">{t.subject}</div>
                </td>
                <td className={td}>
                  {fmtDateTime(t.updatedAt)}
                  {t.updatedBy ? ` · ${t.updatedBy}` : ''}
                </td>
                <td className={`${td} text-right`}>
                  <Button size="sm" variant="link-neutral" onClick={() => setEditing(t)}>
                    {canEdit ? 'Edit' : 'View'}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Modal open={!!editing} width={720} title={editing?.key || 'New template'} onCancel={() => setEditing(null)} destroyOnHidden footer={null}>
        <Form
          layout="vertical"
          disabled={!canEdit}
          initialValues={editing || {}}
          onFinish={async (v) => {
            try {
              setRows(await placementService.saveTemplate(v.key || editing?.key, v));
              setEditing(null);
              toast.success('Template saved');
            } catch (e) {
              toast.error(errorMessage(e));
            }
          }}
        >
          {!editing?.key && (
            <Form.Item name="key" label="Key" rules={[{ required: true, pattern: /^[A-Za-z]{2,4}-[A-Za-z0-9]{2,6}$/, message: 'Like INS-T01' }]}>
              <Input maxLength={20} />
            </Form.Item>
          )}
          <Form.Item name="name" label="Name" rules={[{ required: true }]}>
            <Input maxLength={120} />
          </Form.Item>
          <Form.Item name="subject" label="Subject" rules={[{ required: true }]}>
            <Input maxLength={300} />
          </Form.Item>
          <Form.Item name="body" label="Body" rules={[{ required: true }]}>
            <FieldTextarea minRows={10} />
          </Form.Item>
          {canEdit && <Button type="submit">Save</Button>}
        </Form>
      </Modal>
    </>
  );
}
