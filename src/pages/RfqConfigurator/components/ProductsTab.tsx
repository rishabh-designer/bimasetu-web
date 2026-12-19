import { SyncOutlined } from '@ant-design/icons';
import { Alert, Checkbox, Input, Modal, Select, Skeleton, Table } from 'antd';
import { useMemo, useState } from 'react';
import Button from '../../../components/Button';
import { Chip } from '../../../components/Chips';
import { useApi } from '../../../hooks/useApi';
import rfqService, {
  BimasetuProduct,
  BkProduct,
  ConfigOverview,
  RfqProduct,
} from '../../../services/rfq';
import { errorMessage, fmtDateTime } from '../../../utils/format';
import { RfqConfigOps } from '../operations';

const bkLabel = (p: BkProduct) =>
  `${p.parentName ? `${p.parentName} › ` : ''}${p.name} · #${p.bkProductId}`;

type Ops = Pick<
  RfqConfigOps,
  'busy' | 'addProduct' | 'linkProduct' | 'syncProducts' | 'setProductStatus'
>;

/**
 * Products and their RFQ forms. Each BK product has its own form; an opportunity opens the form of the BK product its
 * BimaSetu product is mapped to. A new form starts empty or as a copy of an existing one (e.g. a seeded form two
 * products used to share), which can then be retired.
 */
export default function ProductsTab({
  data,
  op,
}: {
  data: ConfigOverview;
  op: Ops;
}) {
  const bk = useApi(() => rfqService.bkProducts(), [data.products.length]);
  const [creating, setCreating] = useState<{ bkProductId?: number } | null>(
    null,
  );
  const [showRetired, setShowRetired] = useState(false);
  const [name, setName] = useState('');
  const bkList = useMemo(() => bk.data?.products || [], [bk.data]);
  const byBk = useMemo(
    () => Object.fromEntries(bkList.map((p) => [p.bkProductId, p])),
    [bkList],
  );
  const active = data.products.filter((p) => p.status === 'ACTIVE');
  const formByBk: Record<number, RfqProduct> = Object.fromEntries(
    active.filter((p) => p.bkProductId).map((p) => [p.bkProductId!, p]),
  );
  const formById: Record<number, RfqProduct> = Object.fromEntries(
    data.products.map((p) => [p.id, p]),
  );
  const qCount = (id: number) =>
    data.questions.filter(
      (q) => q.status === 'ACTIVE' && q.products.includes(id),
    ).length;
  const [showInactive, setShowInactive] = useState(false);

  if (bk.loading && !bk.data) return <Skeleton active />;
  const connected = !!bk.data?.connected;
  const noForm = data.bimasetuProducts.filter(
    (b) => b.active && b.bkProductId && !b.rfqProductId,
  ).length;

  return (
    <div className="grid gap-6">
      {bk.error && (
        <Alert
          type="error"
          showIcon
          message="Could not read the BK product master"
          description={errorMessage(bk.error)}
        />
      )}
      {bk.data && !connected && (
        <Alert
          type="warning"
          showIcon
          message="Not connected to the BK product master"
          description="BK_GATEWAY_URL is not set on bimasetu-api, so forms can only be added by name."
        />
      )}

      {/* opportunity products (BK's products) → their RFQ form */}
      <section className="grid gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="m-0 text-base font-semibold">
              Opportunity Products
            </h3>
            <p className="m-0 mt-1 text-sm text-neutral-500">
              BimaSetu's products come from BK admin, so each is its own BK
              product. An opportunity on a product opens that product's RFQ form
              directly.
            </p>
          </div>
          <Checkbox
            checked={showInactive}
            onChange={(e) => setShowInactive(e.target.checked)}
          >
            Show products not offered
          </Checkbox>
        </div>
        {noForm > 0 && (
          <Alert
            type="info"
            showIcon
            message={`${noForm} offered product${noForm === 1 ? ' has' : 's have'} no RFQ form yet`}
            description="RMs can't create an RFQ on these products until each has a form."
          />
        )}
        <Table<BimasetuProduct>
          className="line-table-wrap"
          size="small"
          rowKey="id"
          pagination={false}
          scroll={{ x: 'max-content' }}
          dataSource={data.bimasetuProducts.filter(
            (b) => showInactive || b.active,
          )}
          rowClassName={(b) => (b.active ? '' : 'opacity-50')}
          columns={[
            {
              title: 'BimaSetu product',
              render: (_, b) => (
                <span>
                  <b>{b.name}</b>
                  <span className="block text-xs text-neutral-500">
                    {b.category}
                  </span>
                </span>
              ),
            },
            {
              title: 'BK product',
              render: (_, b) =>
                b.bkProductId ? (
                  <Chip>#{b.bkProductId}</Chip>
                ) : (
                  <span className="text-sm text-neutral-400">
                    Not a BK product
                  </span>
                ),
            },
            {
              title: 'RFQ form',
              render: (_, b) => {
                if (!b.bkProductId)
                  return (
                    <span className="text-sm text-neutral-400">
                      None (predates the BK catalog)
                    </span>
                  );
                const form = b.rfqProductId ? formById[b.rfqProductId] : null;
                if (form)
                  return (
                    <span className="flex flex-wrap items-center gap-2">
                      <Chip tone="green">{form.name}</Chip>
                      <span className="text-xs text-neutral-500">
                        {qCount(form.id)} questions
                      </span>
                    </span>
                  );
                return connected ? (
                  <Button
                    size="sm"
                    variant="tertiary"
                    disabled={op.busy}
                    onClick={() => setCreating({ bkProductId: b.bkProductId! })}
                  >
                    Create its form
                  </Button>
                ) : (
                  <Chip tone="amber">No form</Chip>
                );
              },
            },
          ]}
        />
      </section>

      {/* the forms themselves */}
      <section className="grid gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="m-0 text-base font-semibold">RFQ Forms</h3>
            <p className="m-0 mt-1 text-sm text-neutral-500">
              One form per BK product, named as in BK admin. Retire a shared
              form once each of its products has its own.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Checkbox
              checked={showRetired}
              onChange={(e) => setShowRetired(e.target.checked)}
            >
              Show retired
            </Checkbox>
            {connected ? (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={op.busy}
                  onClick={() => setCreating({})}
                >
                  + New form
                </Button>
                <Button
                  size="sm"
                  variant="secondary-neutral"
                  icon={<SyncOutlined />}
                  disabled={op.busy}
                  onClick={async () => {
                    await op.syncProducts();
                    bk.reload();
                  }}
                >
                  Sync names from BK
                </Button>
              </>
            ) : (
              <>
                <Input
                  size="small"
                  className="w-[220px]"
                  placeholder="New form name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  aria-label="New form name"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={op.busy || !name.trim()}
                  onClick={async () => {
                    if (await op.addProduct({ name: name.trim() }, name.trim()))
                      setName('');
                  }}
                >
                  + Add form
                </Button>
              </>
            )}
          </div>
        </div>
        <Table<RfqProduct>
          className="line-table-wrap"
          size="small"
          rowKey="id"
          pagination={false}
          scroll={{ x: 'max-content' }}
          dataSource={data.products.filter(
            (p) => showRetired || p.status === 'ACTIVE',
          )}
          rowClassName={(p) => (p.status === 'ACTIVE' ? '' : 'opacity-50')}
          columns={[
            {
              title: 'Form',
              render: (_, p) => (
                <span>
                  <b>{p.name}</b>
                  {p.status !== 'ACTIVE' && (
                    <Chip className="ml-2">Retired</Chip>
                  )}
                  {p.copiedFrom && formById[p.copiedFrom] && (
                    <span className="block text-xs text-neutral-500">
                      Copied from {formById[p.copiedFrom].name}
                    </span>
                  )}
                </span>
              ),
            },
            { title: 'Matrix column', dataIndex: 'shortName', width: 120 },
            { title: 'Questions', width: 90, render: (_, p) => qCount(p.id) },
            {
              title: 'BK product',
              render: (_, p) => {
                const current = p.bkProductId ? byBk[p.bkProductId] : undefined;
                if (!connected || p.status !== 'ACTIVE')
                  return p.bkProductId ? (
                    <Chip>#{p.bkProductId}</Chip>
                  ) : (
                    <span className="text-neutral-400">-</span>
                  );
                return (
                  <div className="flex flex-wrap items-center gap-2">
                    <Select
                      showSearch
                      allowClear
                      className="min-w-[260px]"
                      placeholder="Link to a BK product"
                      optionFilterProp="label"
                      value={p.bkProductId || undefined}
                      disabled={op.busy}
                      onChange={(v) => op.linkProduct(p.id, v ?? null)}
                      options={bkList
                        .filter(
                          (b) =>
                            b.bkProductId === p.bkProductId ||
                            !formByBk[b.bkProductId],
                        )
                        .map((b) => ({
                          value: b.bkProductId,
                          label: bkLabel(b),
                        }))}
                      aria-label={`BK product for ${p.name}`}
                    />
                    {p.bkProductId && !current && (
                      <Chip tone="red">#{p.bkProductId} no longer in BK</Chip>
                    )}
                  </div>
                );
              },
            },
            {
              title: 'Last synced',
              width: 150,
              render: (_, p) => (p.syncedAt ? fmtDateTime(p.syncedAt) : '-'),
            },
            {
              title: '',
              width: 90,
              render: (_, p) => (
                <Button
                  size="sm"
                  variant="tertiary-neutral"
                  disabled={op.busy}
                  onClick={() =>
                    op.setProductStatus(p.id, p.status === 'ACTIVE')
                  }
                >
                  {p.status === 'ACTIVE' ? 'Retire' : 'Restore'}
                </Button>
              ),
            },
          ]}
        />
      </section>

      {creating && (
        <CreateFormModal
          bkList={bkList.filter((b) => !formByBk[b.bkProductId])}
          forms={active}
          initialBk={creating.bkProductId}
          busy={op.busy}
          qCount={qCount}
          onClose={() => setCreating(null)}
          onCreate={async (bkProductId, copyFrom) => {
            const b = byBk[bkProductId];
            if (
              await op.addProduct({ bkProductId, copyFrom }, b?.name || 'Form')
            ) {
              setCreating(null);
              bk.reload();
            }
          }}
        />
      )}
    </div>
  );
}

/** A new RFQ form for one BK product, starting empty or as a copy of an existing form's questions. */
function CreateFormModal({
  bkList,
  forms,
  initialBk,
  busy,
  qCount,
  onClose,
  onCreate,
}: {
  bkList: BkProduct[];
  forms: RfqProduct[];
  initialBk?: number;
  busy: boolean;
  qCount: (id: number) => number;
  onClose: () => void;
  onCreate: (bkProductId: number, copyFrom?: number) => void;
}) {
  const [bkId, setBkId] = useState<number | undefined>(initialBk);
  const [from, setFrom] = useState<number | 'empty' | undefined>();
  const chosen = bkList.find((b) => b.bkProductId === bkId);
  return (
    <Modal
      open
      title="Create an RFQ Form"
      onCancel={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary-neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            loading={busy}
            disabled={!bkId || from === undefined}
            onClick={() =>
              onCreate(bkId!, from === 'empty' ? undefined : (from as number))
            }
          >
            Create form
          </Button>
        </div>
      }
    >
      <div className="grid gap-3">
        <label className="grid gap-1">
          <span className="text-sm font-semibold">BK product</span>
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="The product this form is for"
            value={bkId}
            onChange={setBkId}
            disabled={!!initialBk}
            options={bkList.map((b) => ({
              value: b.bkProductId,
              label: bkLabel(b),
            }))}
          />
        </label>
        {chosen && (
          <p className="m-0 text-sm text-neutral-500">
            The form is named “{chosen.name}”, as in BK admin.
          </p>
        )}
        <label className="grid gap-1">
          <span className="text-sm font-semibold">Start from</span>
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="Copy an existing form, or start empty"
            value={from}
            onChange={setFrom}
            options={[
              { value: 'empty', label: 'An empty form' },
              ...forms.map((f) => ({
                value: f.id,
                label: `Copy of ${f.name} (${qCount(f.id)} questions)`,
              })),
            ]}
          />
        </label>
        <p className="m-0 text-xs text-neutral-500">
          A copy starts with the same questions in the same order; after that
          the two forms are edited separately in the Product matrix.
        </p>
      </div>
    </Modal>
  );
}
