import {Button, Descriptions, Skeleton, Tag} from 'antd';
import { copyText } from '../../../utils/clipboard';
import { useEffect, useState } from 'react';
import Card from '../../../components/Card';
import lineService from '../../../services/lines';
import { BkPolicy } from '../../../services/types';
import { fmtDate, inr } from '../../../utils/format';
import { toast } from '../../../components/Toast';

/**
 * The policy of a website purchase, as BK has it now. BimaSetu keeps only BK's policy id: the number, dates and the
 * copy are read from BK, and the copy opens through a short-lived link BK gives each time.
 */
export default function PolicyCard({ lineId, bkPolicyId }: { lineId: number; bkPolicyId: number }) {
  const [policy, setPolicy] = useState<BkPolicy | null>(null);
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    setLoading(true);
    lineService
      .policy(lineId)
      .then((r) => live && setPolicy(r?.policy || null))
      .catch(() => live && setFailed(true))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [lineId, bkPolicyId]);

  const [openingRhl, setOpeningRhl] = useState(false);
  // the client's documents (QA, Liability): proposal form and mandate letter, as BK tracks them
  const [docs, setDocs] = useState<any>(null);
  const [sending, setSending] = useState(false);
  useEffect(() => {
    let live = true;
    lineService
      .policyDocuments(lineId)
      .then((r) => live && setDocs(r?.documents || null))
      .catch(() => live && setDocs(null));
    return () => {
      live = false;
    };
  }, [lineId, bkPolicyId]);
  const copy = async (link?: string | null, what = 'Link') =>
    link && ((await copyText(link)) ? toast.success(`${what} copied`) : toast.error('Could not copy. Select the link and copy it.'));
  const sendPf = async () => {
    setSending(true);
    try {
      const r: any = await lineService.sendProposalFormLink(lineId);
      if (r?.sent) toast.success('BK emailed the proposal form link to the client');
      else toast.info(r?.reason || 'Already with the client - copy the link instead');
      const d = await lineService.policyDocuments(lineId);
      setDocs(d?.documents || null);
    } catch (e: any) {
      toast.error(e?.message || 'Could not send the proposal form link');
    } finally {
      setSending(false);
    }
  };
  const openMandate = async () => {
    try {
      const r = await lineService.policyDocuments(lineId, true);
      if (r?.documents?.mandateLetter?.link) window.open(r.documents.mandateLetter.link, '_blank', 'noopener');
      else toast.warning('BK has no signed mandate letter yet');
    } catch (e: any) {
      toast.error(e?.message || 'Could not open the mandate letter from BK');
    }
  };
  const PF_STATUS: Record<string, [string, string]> = {
    'not-started': ['Not sent', 'default'],
    started: ['Sent · not filled', 'orange'],
    filled: ['Filled · not signed', 'orange'],
    signed: ['Signed', 'green'],
  };
  // the RHL (risk held letter) BK makes with the policy, as the website's payment page offers it
  const openRhl = async () => {
    setOpeningRhl(true);
    try {
      const r = await lineService.policy(lineId, true);
      if (r?.policy?.rhlLink) window.open(r.policy.rhlLink, '_blank', 'noopener');
      else toast.warning('BK has no RHL for this policy');
    } catch (e: any) {
      toast.error(e?.message || 'Could not open the RHL from BK');
    } finally {
      setOpeningRhl(false);
    }
  };

  const openCopy = async () => {
    setOpening(true);
    try {
      const r = await lineService.policy(lineId, true);
      if (r?.policy?.copyLink) window.open(r.policy.copyLink, '_blank', 'noopener');
      else toast.warning('BK has no policy copy for this policy yet');
    } catch (e: any) {
      toast.error(e?.message || 'Could not open the policy copy from BK');
    } finally {
      setOpening(false);
    }
  };

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <div className="text-base font-semibold">Policy</div>
        <div className="flex gap-2">
          {policy?.hasRhl && (
            <Button loading={openingRhl} onClick={openRhl}>
              View RHL
            </Button>
          )}
          <Button type="primary" loading={opening} disabled={!policy?.hasCopy} onClick={openCopy}>
            View policy copy
          </Button>
        </div>
      </div>
      {loading ? (
        <Skeleton active paragraph={{ rows: 2 }} />
      ) : failed || !policy ? (
        <div className="text-sm text-neutral-500">BK policy {bkPolicyId} · could not be read from BK just now</div>
      ) : (
        <Descriptions size="small" column={{ xs: 1, md: 3 }}>
          <Descriptions.Item label="Policy number">{policy.policyNumber || policy.internalNumber || '-'}</Descriptions.Item>
          <Descriptions.Item label="Insurer">{policy.insurerName || '-'}</Descriptions.Item>
          <Descriptions.Item label="Premium">{policy.premium ? inr(policy.premium) : '-'}</Descriptions.Item>
          <Descriptions.Item label="Starts">{policy.startDate ? fmtDate(policy.startDate) : '-'}</Descriptions.Item>
          <Descriptions.Item label="Ends">{policy.endDate ? fmtDate(policy.endDate) : '-'}</Descriptions.Item>
          <Descriptions.Item label="Copy">
            {policy.hasCopy ? 'From BK' : 'Awaited from the insurer'}
          </Descriptions.Item>
        </Descriptions>
      )}
      {docs && (
        <div className="mt-3 border-t border-neutral-100 pt-3">
          <div className="mb-2 text-sm font-semibold">Policy documents from the client</div>
          {docs.proposalForm?.applies && (
            <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
              <span className="w-36 text-neutral-500">Proposal form</span>
              <Tag color={PF_STATUS[docs.proposalForm.status]?.[1] || 'default'}>
                {PF_STATUS[docs.proposalForm.status]?.[0] || docs.proposalForm.status}
              </Tag>
              {docs.proposalForm.status !== 'signed' && (
                <>
                  <Button size="small" loading={sending} onClick={sendPf}>
                    Send link to client
                  </Button>
                  <Button size="small" type="link" onClick={() => copy(docs.proposalForm.link, 'Proposal form link')}>
                    Copy link
                  </Button>
                </>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="w-36 text-neutral-500">Mandate letter</span>
            <Tag color={docs.mandateLetter?.signed ? 'green' : 'orange'}>{docs.mandateLetter?.signed ? 'Signed' : 'Not signed'}</Tag>
            {docs.mandateLetter?.signed ? (
              <Button size="small" type="link" onClick={openMandate}>
                View signed letter
              </Button>
            ) : (
              <Button size="small" type="link" onClick={() => copy(docs.mandateLetter?.signingLink, 'Mandate letter signing link')}>
                Copy signing link
              </Button>
            )}
          </div>
          <div className="mt-1 text-xs text-neutral-500">
            The client signs in on BK's website with their mobile OTP to fill, sign and upload. Kept in BK.
          </div>
        </div>
      )}
    </Card>
  );
}
