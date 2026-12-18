import { Alert, Descriptions } from 'antd';
import { Link } from 'react-router-dom';
import { Chip } from '../../../components/Chips';
import { RenewalBlock } from '../../../services/renewals';
import { fmtDate, inr } from '../../../utils/format';

/** The header chips of a renewal opportunity: always Non-DUA, and when it is due. */
export function RenewalChips({ renewal }: { renewal: RenewalBlock }) {
  return (
    <>
      <Chip tone="violet">Non-DUA · renewal</Chip>
      {renewal.due && (
        <Chip tone={renewal.urgent ? 'red' : 'neutral'}>
          Renewal due {fmtDate(renewal.due)}
        </Chip>
      )}
      {renewal.priority && renewal.state === 'OPEN' && (
        <Chip tone={renewal.priority === 'P1' ? 'red' : 'amber'}>
          {renewal.priority}
        </Chip>
      )}
    </>
  );
}

/**
 * The red banner on a renewal still to be saved (developer guide): how close the policy is to expiring, or how long it
 * has been lapsed, and the premium at stake. A product taken off the renewal master says so instead.
 */
export function RenewalBanner({ renewal }: { renewal: RenewalBlock }) {
  if (renewal.nonRenewable)
    return (
      <Alert
        className="mb-4"
        type="info"
        showIcon
        message={renewal.nonRenewable}
        description="It is left out of the renewal lists and Renewal %."
      />
    );
  if (renewal.state !== 'OPEN' || renewal.daysToExpiry === null) return null;
  const premium = renewal.policy.premium
    ? ` · ${inr(renewal.policy.premium)} of premium`
    : '';
  if (renewal.lapsed)
    return (
      <Alert
        className="mb-4"
        type="error"
        showIcon
        message={`Lapsed ${-renewal.daysToExpiry} day${renewal.daysToExpiry === -1 ? '' : 's'} ago - uninsured since ${fmtDate(renewal.due)}${premium}`}
      />
    );
  if (!renewal.urgent) return null;
  return (
    <Alert
      className="mb-4"
      type="error"
      showIcon
      message={`Renewal at risk. ${renewal.daysToExpiry === 0 ? 'Expires today' : `Expires in ${renewal.daysToExpiry} day${renewal.daysToExpiry === 1 ? '' : 's'}`} - ${fmtDate(renewal.due)}${premium}`}
    />
  );
}

/** "Fetched from last year": what the renewal opened with, so the RM checks instead of asking again. */
export function RenewalFetched({ renewal }: { renewal: RenewalBlock }) {
  const p = renewal.policy;
  return (
    <div className="mb-6 rounded-xl border border-solid border-blue-200 bg-blue-50 p-4">
      <h3 className="m-0 mb-2 text-sm-sb text-neutral-900">
        Fetched from Last Year
      </h3>
      <Descriptions column={{ xs: 1, md: 2 }} size="small">
        <Descriptions.Item label="Expiring policy">
          {[p.number || p.internalNumber, p.insurer].filter(Boolean).join(' · ') ||
            '-'}
          {renewal.due ? ` · expires ${fmtDate(renewal.due)}` : ''}
        </Descriptions.Item>
        <Descriptions.Item label="Last year's premium">
          {p.premium ? inr(p.premium) : '-'}
        </Descriptions.Item>
        <Descriptions.Item label="Bought as">
          {renewal.boughtAs
            ? renewal.boughtAs === 'DUA'
              ? 'DUA - rater-priced'
              : 'Non-DUA - placement'
            : '-'}
          {renewal.freshLineId && (
            <Link
              to={`/opportunities/${renewal.freshLineId}`}
              className="ml-2 text-primary-400"
            >
              {renewal.freshCode || 'Opportunity'}
            </Link>
          )}
        </Descriptions.Item>
        <Descriptions.Item label="Requirement">
          {renewal.requirementFetched
            ? `${renewal.requirementFetched} answer${renewal.requirementFetched === 1 ? '' : 's'} carried over`
            : 'Nothing to carry over'}
        </Descriptions.Item>
        <Descriptions.Item label="RFQ">
          {renewal.rfqFields
            ? `${renewal.rfqFields.code} · ${renewal.rfqFields.filled} of ${renewal.rfqFields.total} fields · ${renewal.rfqCase === 'CARRIED' ? "last year's RFQ" : 'pre-filled from the DUA purchase'}`
            : 'Not created yet'}
        </Descriptions.Item>
        <Descriptions.Item label="KYC">
          {renewal.kyc
            ? renewal.kyc.verified
              ? `Verified${renewal.kyc.verifiedAt ? ` · ${fmtDate(renewal.kyc.verifiedAt)}` : ''}`
              : 'Not verified'
            : '-'}
        </Descriptions.Item>
        <Descriptions.Item label="Contact">
          {renewal.contact
            ? [renewal.contact.name, renewal.contact.email]
                .filter(Boolean)
                .join(' · ') || '-'
            : '-'}
        </Descriptions.Item>
      </Descriptions>
    </div>
  );
}
