import { Select } from 'antd';
import { useEffect, useState } from 'react';
import lineService, { InsurerBranch } from '../../../services/lines';
import { errorMessage } from '../../../utils/format';

export interface BranchPick {
  branch?: string;
  vaatunBranchId?: number | null;
}

/**
 * QA: the insurer's branches as BK-admin maps them (synced from Vaatun). Optional: when BK has none mapped it says so.
 * `value` is the Vaatun branch id; onChange gives the label too (kept on the opportunity as the insurer branch).
 */
export default function InsurerBranchSelect({
  lineId,
  insurerId,
  value,
  onChange,
  onLoaded,
}: {
  lineId: number;
  insurerId?: number | null;
  value?: number | null;
  onChange: (pick: BranchPick) => void;
  /** How many branches BK maps to the insurer (null while loading or when they could not be read). */
  onLoaded?: (count: number | null) => void;
}) {
  const [branches, setBranches] = useState<InsurerBranch[]>([]);
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setBranches([]);
    setNote(null);
    onLoaded?.(null);
    if (!insurerId) return;
    setLoading(true);
    lineService
      .insurerBranches(lineId, insurerId)
      .then((r) => {
        if (!live) return;
        setBranches(r.branches);
        onLoaded?.(r.branches.filter((b) => b.vaatunBranchId != null).length);
        if (!r.branches.length)
          setNote(`BK has no branches mapped to ${r.insurerName}. Leave it empty, or ask BK admin to map them.`);
      })
      .catch((e) => live && setNote(`Could not load the branches: ${errorMessage(e)}`))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [lineId, insurerId]);

  return (
    <div>
      <Select
        className="w-full"
        allowClear
        showSearch
        loading={loading}
        disabled={!insurerId || (!loading && !branches.length)}
        placeholder={insurerId ? 'Pick the insurer branch' : 'Pick the insurer first'}
        value={value ?? undefined}
        optionFilterProp="label"
        options={branches
          .filter((b) => b.vaatunBranchId != null)
          .map((b) => ({ value: b.vaatunBranchId as number, label: b.label, title: b.address || b.label }))}
        onChange={(v) => {
          const b = branches.find((x) => x.vaatunBranchId === v);
          onChange(b ? { branch: b.label, vaatunBranchId: b.vaatunBranchId } : {});
        }}
      />
      {note && <div className="mt-1 text-xs text-neutral-500">{note}</div>}
    </div>
  );
}
