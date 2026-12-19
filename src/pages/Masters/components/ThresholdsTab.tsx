import { App, InputNumber, Select, Skeleton, Table } from 'antd';
import { useEffect, useState } from 'react';
import Button from '../../../components/Button';
import { Chip } from '../../../components/Chips';
import { useAuth, useMasters } from '../../../context/AuthContext';
import { useApi } from '../../../hooks/useApi';
import mastersService, { Setting } from '../../../services/masters';
import { errorMessage } from '../../../utils/format';
import { toast } from '../../../components/Toast';

/**
 * Thresholds, product-wise (feedback #3). Each threshold has a default; a product can have its own value,
 * which wins for that product's opportunities. Leave a product's field blank to follow the default.
 */
export default function ThresholdsTab() {
  const { user, refreshMasters } = useAuth();
  const m = useMasters();
  const { message } = App.useApp();
  const api = useApi(() => mastersService.settings(), []);
  const [defaults, setDefaults] = useState<Record<string, number>>({});
  const [productId, setProductId] = useState<number | null>(null);
  const [own, setOwn] = useState<Record<string, number | null>>({});
  const [busy, setBusy] = useState(false);
  const admin = user?.role === 'ADMIN';
  const rows = api.data;

  useEffect(() => {
    if (rows)
      setDefaults(
        Object.fromEntries(rows.map((s) => [s.settingKey, Number(s.value)])),
      );
  }, [rows]);
  useEffect(() => {
    if (rows && productId)
      setOwn(
        Object.fromEntries(
          rows.map((s) => [
            s.settingKey,
            s.perProduct.find((p) => p.productId === productId)?.value ?? null,
          ]),
        ),
      );
  }, [rows, productId]);
  if (!rows) return <Skeleton active />;

  const run = async (work: () => Promise<Setting[]>, done: string) => {
    setBusy(true);
    try {
      api.setData(await work());
      await refreshMasters();
      toast.success(done);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const productName = m.products.find((p) => p.id === productId)?.name;

  return (
    <div className="grid gap-6 xl:grid-cols-5">
      <div className="xl:col-span-3">
        <div className="mb-2 text-md-sb text-neutral-900">Defaults</div>
        <Table<Setting>
          className="line-table-wrap"
          rowKey="settingKey"
          size="middle"
          pagination={false}
          dataSource={rows}
          columns={[
            {
              title: 'Threshold',
              render: (_, s) => (
                <div>
                  <div className="font-medium">{s.description}</div>
                  <div className="text-xs text-neutral-500">{s.unit}</div>
                </div>
              ),
            },
            {
              title: 'Default',
              width: 130,
              render: (_, s) => (
                <InputNumber
                  min={s.min ?? 0}
                  precision={0}
                  className="w-28"
                  disabled={!admin}
                  value={defaults[s.settingKey]}
                  onChange={(v) =>
                    setDefaults((d) => ({ ...d, [s.settingKey]: Number(v) }))
                  }
                />
              ),
            },
            {
              title: 'Products with their own value',
              render: (_, s) =>
                s.perProduct.length ? (
                  <div className="flex flex-wrap gap-1">
                    {s.perProduct.map((p) => (
                      <button
                        key={p.productId}
                        type="button"
                        className="cursor-pointer border-0 bg-transparent p-0"
                        onClick={() => setProductId(p.productId)}
                      >
                        <Chip tone="violet">
                          {p.productName} · {p.value}
                        </Chip>
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="text-xs text-neutral-400">
                    every product follows the default
                  </span>
                ),
            },
          ]}
        />
        {admin && (
          <Button
            className="mt-3"
            loading={busy}
            onClick={() =>
              run(
                () => mastersService.updateSettings(defaults),
                'Defaults saved',
              )
            }
          >
            Save defaults
          </Button>
        )}
      </div>
      <div className="xl:col-span-2">
        <div className="mb-2 text-md-sb text-neutral-900">
          A product’s own values
        </div>
        <Select
          className="mb-3 w-full"
          showSearch
          optionFilterProp="label"
          placeholder="Choose a product"
          value={productId ?? undefined}
          onChange={setProductId}
          options={m.products.map((p) => ({
            value: p.id,
            label: p.name,
          }))}
        />
        {productId ? (
          <>
            {rows.map((s) => (
              <div
                key={s.settingKey}
                className="mb-2 flex items-center justify-between gap-3"
              >
                <div className="text-sm">
                  {s.description}
                  <div className="text-xs text-neutral-500">
                    {s.unit} · default {s.value}
                  </div>
                </div>
                <InputNumber
                  min={s.min ?? 0}
                  precision={0}
                  className="w-28 shrink-0"
                  disabled={!admin}
                  placeholder={`${s.value}`}
                  value={own[s.settingKey] ?? undefined}
                  onChange={(v) =>
                    setOwn((o) => ({
                      ...o,
                      [s.settingKey]: v === null ? null : Number(v),
                    }))
                  }
                />
              </div>
            ))}
            <div className="mb-3 text-xs text-neutral-500">
              Blank = follows the default.
            </div>
            {admin && (
              <div className="flex gap-2">
                <Button
                  loading={busy}
                  onClick={() =>
                    run(
                      () =>
                        mastersService.updateProductSettings(productId, own),
                      `${productName}: own values saved`,
                    )
                  }
                >
                  Save for {productName}
                </Button>
                <Button
                  variant="secondary-neutral"
                  disabled={busy}
                  onClick={() =>
                    run(
                      () => mastersService.updateProductSettings(productId, {}),
                      `${productName} follows every default again`,
                    )
                  }
                >
                  Reset to defaults
                </Button>
              </div>
            )}
          </>
        ) : (
          <div className="rounded-lg border border-dashed border-neutral-200 p-4 text-sm text-neutral-500">
            Pick a product to give it its own thresholds - for example a longer
            quote validity, or more call attempts before it closes Unreachable.
          </div>
        )}
      </div>
    </div>
  );
}
