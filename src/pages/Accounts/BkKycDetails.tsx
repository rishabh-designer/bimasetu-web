import {Button} from 'antd';
import { useState } from 'react';
import accountService from '../../services/accounts';
import { BkCompanyKyc } from '../../services/types';
import { toast } from '../../components/Toast';

/**
 * KYC verified by the insurer on BK's website: the PAN, GSTIN and documents stay in BK and are read from it when
 * asked for (with short-lived links to the documents) — BimaSetu keeps none of them.
 */
export default function BkKycDetails({ accountId }: { accountId: number }) {
  const [kyc, setKyc] = useState<BkCompanyKyc | null>(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const r = await accountService.bkKyc(accountId, true);
      if (r?.kyc) setKyc(r.kyc);
      else toast.warning('BK has no KYC for this customer');
    } catch (e: any) {
      toast.error(e?.message || 'Could not read the KYC from BK');
    } finally {
      setLoading(false);
    }
  };

  if (!kyc) {
    return (
      <Button type="link" size="small" className="!px-0" loading={loading} onClick={load}>
        View KYC from BK
      </Button>
    );
  }
  const doc = (label: string, href?: string | null) =>
    href ? (
      <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="mr-3">
        {label}
      </a>
    ) : null;
  return (
    <div className="mt-1 text-xs text-neutral-600">
      <div>
        PAN {kyc.pan || '-'}
        {kyc.gstin ? ` · GSTIN ${kyc.gstin}` : ''}
        {kyc.aadhaarLast4 ? ` · Aadhaar •••• ${kyc.aadhaarLast4}` : ''}
      </div>
      <div>
        {doc('PAN card', kyc.links?.pan)}
        {doc('GST certificate', kyc.links?.gst)}
        {doc('Aadhaar', kyc.links?.aadhaar)}
        <span className="text-neutral-400">from BK</span>
      </div>
    </div>
  );
}
