import type { SamePanAccount } from '../../services/types';
import {
  Alert,
  App,
  Descriptions,
  Modal,
  Popconfirm,
  Select,
  Skeleton,
  Tabs,
} from 'antd';
import { AlertTriangle } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { usePageCrumb } from '../../context/PageCrumbContext';
import ActivityList from '../../components/ActivityList';
import Button from '../../components/Button';
import Card from '../../components/Card';
import { Chip, ProvisionalChip } from '../../components/Chips';
import EmptyState from '../../components/EmptyState';
import LineTable from '../../components/LineTable';
import PageHeader from '../../components/PageHeader';
import { useAuth, useMasters } from '../../context/AuthContext';
import abmService from '../../services/abmAssignment';
import accountService from '../../services/accounts';
import {
  Account,
  Compliance,
  Contact,
  CustomerType,
} from '../../services/types';
import { openAuthenticatedFile } from '../../utils/getRestClient';
import { errorMessage, fmtDate, toTitleCase } from '../../utils/format';
import NewOpportunityButton from '../Opportunities/components/NewOpportunityButton';
import ContactModal from './components/ContactModal';
import KycModal from './components/KycModal';
import ProfileModal from './components/ProfileModal';
import BkKycDetails from './BkKycDetails';
import AccountPolicies from './AccountPolicies';
import AccountVaatun from './AccountVaatun';
import AccountRenewals from './AccountRenewals';
import { useAccount360 } from './operations';
import SourceFields from '../../components/SourceFields';
import { toast } from '../../components/Toast';

/** Account 360 (PRD §13): identity and KYC, contacts, opportunities and lines, policies, activity. */
export default function Account360Page() {
  const id = Number(useParams().id);
  const [policyCount, setPolicyCount] = useState<number | null>(null);
  const [vaatunCount, setVaatunCount] = useState<number | null>(null);
  const [renewalCount, setRenewalCount] = useState<number | null>(null);
  const { user } = useAuth();
  const op = useAccount360(id);
  // the top bar names the account by its code: Accounts / A-42028
  usePageCrumb(op.data?.account.code);
  const [kycOpen, setKycOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [contact, setContact] = useState<Contact | null | undefined>(undefined);
  const [abmOpen, setAbmOpen] = useState(false);

  if (op.loading && !op.data) return <Skeleton active />;
  if (op.error)
    return <Alert type="error" showIcon message={op.error.message} />;
  if (!op.data) return null;
  const { account, contacts, opportunities, activity, permissions } = op.data;

  return (
    <>
      <PageHeader
        title={toTitleCase(account.legalName)}
        subtitle={
          <span className="flex items-center gap-2">
            {account.code} · Owner {account.ownerName} ·{' '}
            {account.abmName && (
              <span title={account.abmHow || undefined}>
                ABM {account.abmName} ·{' '}
              </span>
            )}
            {account.vaatunAccountId ? (
              <Chip tone="violet">From Vaatun · {account.vaatunAccountId}</Chip>
            ) : null}
            {account.lsqProspectId ? (
              <span title={`LeadSquared Prospect ID ${account.lsqProspectId}`}>
                <Chip tone="violet">From LeadSquared</Chip>
              </span>
            ) : null}
            {account.isProvisional ? (
              <ProvisionalChip />
            ) : (
              <Chip tone="green">KYC verified</Chip>
            )}
          </span>
        }
        actions={
          <>
            {permissions.canVerify && (
              <Button
                variant="secondary"
                onClick={() => {
                  op.setKycError(null);
                  setKycOpen(true);
                }}
              >
                Get verified
              </Button>
            )}
            <ReassignAbm
              account={account}
              open={abmOpen}
              setOpen={setAbmOpen}
              onDone={op.reload}
            />
            <NewOpportunityButton
              onCreated={op.reload}
              size="md"
              onAccount={{
                id: account.id,
                legalName: account.legalName,
                isProvisional: account.isProvisional,
                contacts,
              }}
            />
          </>
        }
      />
      {account.isProvisional && (
        <div className="mb-6 flex gap-2 rounded-lg border border-warning-200 bg-warning-50 px-4 py-3">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-warning-700" aria-hidden />
          <div>
            <div className="text-sm font-semibold text-warning-700">Identified but not yet verified</div>
            <div className="mt-0.5 text-xs text-neutral-700">
              {`${account.customerTypeLabel || 'Customer type not set'} - the ${account.customerType === 'SOLE_NOGST' ? 'PAN card and Aadhaar are' : 'PAN card and GST certificate are'} needed before payment details can be obtained. Upload them from Get verified.`}
            </div>
          </div>
        </div>
      )}
      {!!op.data.samePan?.length && (
        <SamePanNotice
          pan={account.pan}
          code={account.code}
          others={op.data.samePan}
          canMerge={!!permissions.canMerge}
          busy={op.saving}
          onMerge={op.mergeIn}
        />
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div>
          <Tabs
            className="bk-tabs"
            items={[
              {
                key: 'profile',
                label: 'Profile',
                children: (
                  <>
                    {permissions.canEdit && (
                      <div className="mb-2 flex justify-end">
                        <Button
                          size="sm"
                          variant="secondary-neutral"
                          onClick={() => setProfileOpen(true)}
                        >
                          Edit profile
                        </Button>
                      </div>
                    )}
                    <ProfileTab
                      account={account}
                      canEditType={permissions.canEditCustomerType}
                      onChangeType={op.setCustomerType}
                    />
                    <ProfileModal
                      account={account}
                      open={profileOpen}
                      saving={op.saving}
                      onClose={() => setProfileOpen(false)}
                      onSave={op.updateProfile}
                    />
                  </>
                ),
              },
              {
                key: 'compliance',
                label: 'Compliance Documents',
                children: (
                  <ComplianceTab
                    account={account}
                    compliance={op.data.compliance}
                    canVerify={permissions.canVerify}
                    onVerify={() => {
                      op.setKycError(null);
                      setKycOpen(true);
                    }}
                  />
                ),
              },
              {
                key: 'opps',
                label: `Opportunities(${opportunities.length})`,
                children: (
                  <>
                    <div className="mb-3 text-xs text-neutral-500">
                      One opportunity is one product. A second product on this
                      account is a new opportunity.
                    </div>
                    <LineTable
                      lines={opportunities}
                      columns={[
                        'product',
                        'stage',
                        'status',
                        'waiting',
                        'owner',
                        'days',
                      ]}
                      emptyTitle="No opportunities on this account"
                    />
                  </>
                ),
              },
              {
                key: 'policies',
                label: policyCount === null ? 'Policies' : `Policies(${policyCount})`,
                // read from BK (QA: the policies after payment), with the copy and RHL; and from Vaatun for an
                // account brought over from it
                children: (
                  <AccountPolicies
                    accountId={id}
                    fromVaatun={!!account.vaatunAccountId}
                    onCount={setPolicyCount}
                  />
                ),
              },
              ...(account.vaatunAccountId
                ? [
                    {
                      key: 'vaatun',
                      label: vaatunCount === null ? 'Vaatun files' : `Vaatun files(${vaatunCount})`,
                      // brought over from Vaatun: its policies, files and contacts, read live from Vaatun
                      children: <AccountVaatun accountId={id} onCount={setVaatunCount} />,
                    },
                  ]
                : []),
              ...(['RM', 'RM_HEAD', 'ADMIN'].includes(user?.role || '')
                ? [
                    {
                      key: 'renewals',
                      label:
                        renewalCount === null
                          ? 'Renewals'
                          : `Renewals(${renewalCount})`,
                      children: (
                        <AccountRenewals
                          accountId={id}
                          onCount={setRenewalCount}
                        />
                      ),
                    },
                  ]
                : []),
              {
                key: 'activity',
                label: 'Activity',
                children: <ActivityList items={activity} showLine />,
              },
            ]}
          />
        </div>
        <Card className="mb-0 h-fit">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="m-0 text-md-sb text-neutral-900">Contacts</h2>
            {permissions.canEdit && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setContact(null)}
              >
                Add
              </Button>
            )}
          </div>
          {contacts.length ? (
            contacts.map((c) => (
              <div
                key={c.id}
                className={`border-b border-neutral-100 py-3 last:border-none ${c.active ? '' : 'opacity-50'}`}
              >
                <div className="text-sm font-medium text-neutral-900">
                  {c.name} {!c.active && <Chip>Inactive</Chip>}
                </div>
                <div className="text-xs text-neutral-500">
                  {c.designation || '-'}
                </div>
                <div className="text-xs text-neutral-600">
                  {[c.mobile, c.email].filter(Boolean).join(' · ')}
                </div>
                {permissions.canEdit && c.active && (
                  <div className="mt-1 flex gap-3">
                    <Button
                      size="sm"
                      variant="link"
                      className="!h-auto !p-0"
                      onClick={() => setContact(c)}
                    >
                      Edit
                    </Button>
                    <Popconfirm
                      title="Deactivate this contact?"
                      onConfirm={() => op.deactivateContact(c.id)}
                    >
                      <Button
                        size="sm"
                        variant="link-neutral"
                        className="!h-auto !p-0"
                      >
                        Deactivate
                      </Button>
                    </Popconfirm>
                  </div>
                )}
              </div>
            ))
          ) : (
            <EmptyState title="No contacts" />
          )}
        </Card>
      </div>
      <KycModal
        account={account}
        open={kycOpen}
        onClose={() => setKycOpen(false)}
        onSubmit={op.verifyKyc}
        saving={op.saving}
        error={op.kycError}
      />
      <ContactModal
        open={contact !== undefined}
        contact={contact || null}
        onClose={() => setContact(undefined)}
        onSave={op.saveContact}
        saving={op.saving}
      />
    </>
  );
}

/**
 * The ABM manager (or Administrator) moves a customer to another ABM executive (v75). The RM stays the
 * owner; the new ABM takes the customer for good, with its open ABM tasks.
 */
function ReassignAbm({
  account,
  open,
  setOpen,
  onDone,
}: {
  account: {
    id: number;
    abmId?: number | null;
    abmName?: string | null;
    isProvisional: boolean;
  };
  open: boolean;
  setOpen: (v: boolean) => void;
  onDone: () => void;
}) {
  const { user } = useAuth();
  const masters = useMasters();
  const { message } = App.useApp();
  const [to, setTo] = useState<number | undefined>();
  const [busy, setBusy] = useState(false);
  if (
    !(user?.role === 'ABM_MGR' || user?.role === 'ADMIN') ||
    (!account.abmId && account.isProvisional)
  )
    return null;
  const submit = async () => {
    if (!to) return;
    setBusy(true);
    try {
      const r = await abmService.reassignCustomer(account.id, to);
      toast.success(
        `ABM is now ${r.abmName} · ${r.tasksMoved} open task(s) moved`,
      );
      setOpen(false);
      onDone();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Button variant="secondary-neutral" onClick={() => setOpen(true)}>
        {account.abmId ? 'Reassign ABM' : 'Assign ABM'}
      </Button>
      <Modal
        open={open}
        maskClosable={false}
        title={account.abmId ? 'Reassign the ABM' : 'Assign an ABM'}
        onCancel={() => setOpen(false)}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary-neutral" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button loading={busy} disabled={!to} onClick={submit}>
              {account.abmId ? 'Reassign' : 'Assign'}
            </Button>
          </div>
        }
      >
        <Select
          className="mb-3 w-full"
          placeholder="Pick an ABM executive"
          value={to}
          onChange={setTo}
          options={masters.users
            .filter(
              (u) => u.role === 'ABM' && u.canOwn && u.id !== account.abmId,
            )
            .map((u) => ({ value: u.id, label: u.name }))}
        />
        <div className="text-xs text-neutral-500">
          The RM stays the owner. The new ABM takes this customer for good, with
          its open ABM tasks; every later opportunity on it goes to them.
        </div>
      </Modal>
    </>
  );
}

const TYPES: { value: CustomerType; label: string }[] = [
  { value: 'CO', label: 'Not a sole proprietor' },
  { value: 'SOLE_GST', label: 'Sole proprietor · has GST' },
  { value: 'SOLE_NOGST', label: 'Sole proprietor · no GST' },
];

/** Profile (prototype Account 360): who the company is, as BimaSetu holds it. */
function ProfileTab({
  account,
  canEditType,
  onChangeType,
}: {
  account: Account;
  canEditType: boolean;
  onChangeType: (t: CustomerType) => Promise<void>;
}) {
  const inrOr = (n?: number | null) =>
    n ? `₹${Number(n).toLocaleString('en-IN')}` : '-';
  return (
    <Descriptions column={2} size="small" bordered>
      <Descriptions.Item label="Legal name">
        {toTitleCase(account.legalName)}
        {account.legalNamePrevious && (
          <div className="text-xs text-neutral-500">
            Created as: {account.legalNamePrevious}
          </div>
        )}
      </Descriptions.Item>
      <Descriptions.Item label="Trade / brand name">
        {account.tradeName || '-'}
      </Descriptions.Item>
      <Descriptions.Item label="Customer type">
        {canEditType ? (
          <Select
            size="small"
            className="w-64"
            value={account.customerType}
            onChange={onChangeType}
            options={TYPES}
          />
        ) : (
          account.customerTypeLabel
        )}
        <div className="text-xs text-neutral-500">
          {canEditType
            ? 'Editable while the account is provisional - it decides the KYC documents.'
            : 'Fixed once the account is verified.'}
        </div>
      </Descriptions.Item>
      <Descriptions.Item label="PAN">{account.pan || '-'}</Descriptions.Item>
      <Descriptions.Item
        label={
          account.customerType === 'SOLE_NOGST'
            ? 'Aadhaar (proprietor)'
            : 'GSTIN'
        }
      >
        {account.customerType === 'SOLE_NOGST'
          ? account.aadhaarLast4
            ? `•••• ${account.aadhaarLast4}`
            : '-'
          : account.gstin || '-'}
        {account.idsMasked && (
          <div className="text-xs text-neutral-500">
            Shown in full to the owner and their manager
          </div>
        )}
      </Descriptions.Item>
      <Descriptions.Item label="KYC">
        {account.isProvisional ? (
          <ProvisionalChip />
        ) : (
          <>
            <Chip tone="green">Verified</Chip>
            <div className="text-xs text-neutral-500">
              {account.kycMethod}{' '}
              {account.kycVerifiedAt
                ? `· ${fmtDate(account.kycVerifiedAt)}`
                : ''}
            </div>
          </>
        )}
        {/* the KYC and documents the customer gave on BK's website, read from BK (QA: visible after an online purchase) */}
        {account.bkCompanyId ? <BkKycDetails accountId={account.id} /> : null}
      </Descriptions.Item>
      <Descriptions.Item label="Registered office">
        {[account.city, account.state].filter(Boolean).join(', ') || '-'}
      </Descriptions.Item>
      <Descriptions.Item label="Industry">
        {account.industry || '-'}
      </Descriptions.Item>
      <Descriptions.Item label="Account source">
        <SourceFields
          value={account.accountSource}
          empty={account.leadSource || '-'}
        />
        <div className="text-xs text-neutral-500">
          Where the customer first came from · fixed when the account is first
          verified; each opportunity keeps its own source
        </div>
      </Descriptions.Item>
      <Descriptions.Item label="Communication address">
        {account.commAddress || '-'}
      </Descriptions.Item>
      <Descriptions.Item label="GST address">
        {account.customerType === 'SOLE_NOGST'
          ? 'Not applicable - no GST'
          : account.gstAddress || 'Read from the GST certificate at KYC'}
        {account.customerType !== 'SOLE_NOGST' && account.gstAddressSource && (
          <div className="text-xs text-neutral-500">
            {account.gstAddressSource === 'OCR'
              ? 'Read by OCR from the GST certificate'
              : 'Typed (OCR could not read it)'}
          </div>
        )}
      </Descriptions.Item>
      <Descriptions.Item label="Employees">
        {account.employees || '-'}
      </Descriptions.Item>
      <Descriptions.Item label="Net revenue">
        {inrOr(account.netRevenue)}
      </Descriptions.Item>
      <Descriptions.Item label="Insurance expense">
        {inrOr(account.insuranceExpense)}
      </Descriptions.Item>
      <Descriptions.Item label="EB expense">
        {inrOr(account.ebExpense)}
      </Descriptions.Item>
      <Descriptions.Item label="Account owner">
        {account.ownerName}
      </Descriptions.Item>
      <Descriptions.Item label="ABM">
        {account.abmName || '-'}
      </Descriptions.Item>
    </Descriptions>
  );
}

/** Compliance documents (prototype Account 360 · feedback #13): identity documents and authority. */
function ComplianceTab({
  account,
  compliance,
  canVerify,
  onVerify,
}: {
  account: Account;
  compliance: Compliance;
  canVerify: boolean;
  onVerify: () => void;
}) {
  const { message } = App.useApp();
  const open = (docId: number) =>
    openAuthenticatedFile(accountService.documentUrl(account.id, docId)).catch(
      (e) => toast.error(errorMessage(e)),
    );
  const held = compliance.identity.filter((r) => r.onFile).length;
  return (
    <>
      <div className="mb-3 flex items-center justify-between">
        <div className="text-md-sb text-neutral-900">Compliance documents</div>
        <span className="text-sm text-neutral-500">{held} on file</span>
      </div>
      {compliance.provisional && (
        <Alert
          className="mb-4"
          type="warning"
          showIcon
          message="Provisional account"
          description={`Missing: ${compliance.missing.join(' and ')}. A payment request cannot be raised until they are uploaded and verified.`}
          action={
            canVerify ? (
              <Button size="sm" onClick={onVerify}>
                Get verified
              </Button>
            ) : undefined
          }
        />
      )}
      <div className="mb-2 text-sm-sb text-neutral-900">
        Identity · {compliance.customerTypeLabel}
      </div>
      <div className="mb-4 divide-y divide-neutral-100 rounded-lg border border-neutral-200">
        {compliance.identity.map((r) => (
          <div
            key={r.docType}
            className="flex items-center justify-between gap-3 p-3"
          >
            <div>
              <div className="text-sm font-medium">
                {r.label}{' '}
                {r.onFile ? (
                  <Chip tone="green">On file</Chip>
                ) : (
                  <Chip tone="amber">Not on file</Chip>
                )}
              </div>
              <div className="text-xs text-neutral-500">
                {r.number ? `${r.number} · ` : ''}
                {r.note}
              </div>
            </div>
            {r.document && (
              <Button
                size="sm"
                variant="secondary-neutral"
                onClick={() => open(r.document!.id)}
              >
                View
              </Button>
            )}
          </div>
        ))}
      </div>
      <div className="mb-2 text-sm-sb text-neutral-900">Authority</div>
      <div className="mb-4 rounded-lg border border-neutral-200 p-3 text-sm">
        Mandate letter <Chip>Not signed yet</Chip>
        <div className="text-xs text-neutral-500">
          Asked on the first post-purchase ticket. One mandate covers the
          account - every insurer, every policy - for a year from signature.
        </div>
      </div>
      {compliance.uploads.length > 0 && (
        <>
          <div className="mb-2 text-sm-sb text-neutral-900">Uploads</div>
          <div className="divide-y divide-neutral-100 rounded-lg border border-neutral-200">
            {compliance.uploads.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between gap-3 p-3 text-sm"
              >
                <div>
                  {d.label} · {d.fileName}{' '}
                  <Chip
                    tone={
                      d.status === 'VERIFIED'
                        ? 'green'
                        : d.status === 'REPLACED'
                          ? 'neutral'
                          : 'blue'
                    }
                  >
                    {d.status === 'VERIFIED'
                      ? 'Verified'
                      : d.status === 'REPLACED'
                        ? 'Replaced'
                        : 'Uploaded'}
                  </Chip>
                  <div className="text-xs text-neutral-500">
                    {d.uploadedByName} · {fmtDate(d.uploadedAt)} · read by{' '}
                    {d.ocrEngine || 'OCR'}
                  </div>
                </div>
                <Button size="sm" variant="link" onClick={() => open(d.id)}>
                  View
                </Button>
              </div>
            ))}
          </div>
        </>
      )}
      <div className="mt-3 text-xs text-neutral-500">
        PAN, GSTIN and Aadhaar show in full only to the account owner and their
        manager. {compliance.kycLine}
      </div>
    </>
  );
}

/**
 * Other accounts with this PAN: likely the same customer, created twice (two Vaatun accounts, or a GSTIN typed
 * differently). The Administrator or a manager merges one into this account; everyone else sees which they are.
 */
function SamePanNotice({
  pan,
  code,
  others,
  canMerge,
  busy,
  onMerge,
}: {
  pan?: string | null;
  code: string;
  others: SamePanAccount[];
  canMerge: boolean;
  busy: boolean;
  onMerge: (fromId: number, fromCode: string) => Promise<boolean>;
}) {
  const { modal } = App.useApp();
  const confirm = (o: SamePanAccount) =>
    modal.confirm({
      title: `Merge ${o.code} into ${code}?`,
      content: (
        <div className="text-sm">
          <p className="mb-2">
            Everything on {o.code} - opportunities, contacts, documents, tasks, payment requests, placement cases and RFQs - moves
            to {code}, with its owner and stage. {code} keeps its own name and owner, and {o.code} no longer opens.
          </p>
          {o.verified && (
            <p className="mb-2">
              If {code} is not verified (or its GSTIN fails its check), it takes {o.code}'s KYC
              {o.gstin ? ` and GSTIN ${o.gstin}` : ''}.
            </p>
          )}
          <p className="m-0 text-neutral-500">This can't be undone from here.</p>
        </div>
      ),
      okText: `Merge ${o.code}`,
      onOk: () => onMerge(o.id, o.code),
    });
  return (
    <Alert
      className="mb-6"
      type="info"
      showIcon
      message={`${others.length === 1 ? 'Another account has' : `${others.length} other accounts have`} this PAN${pan ? ` (${pan})` : ''}`}
      description={
        <div className="flex flex-col gap-1.5">
          {others.map((o) => (
            <div key={o.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Link to={`/accounts/${o.id}`}>
                {o.code} · {toTitleCase(o.legalName)}
              </Link>
              <span className="text-xs text-neutral-500">
                {[
                  o.ownerName && `Owner ${o.ownerName}`,
                  o.verified ? 'KYC verified' : 'Provisional',
                  o.gstin && `GSTIN ${o.gstin}${o.gstinValid ? '' : ' (fails its check - likely mistyped)'}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
              {canMerge && (
                <Button size="sm" variant="secondary-neutral" loading={busy} onClick={() => confirm(o)}>
                  Merge into this account
                </Button>
              )}
            </div>
          ))}
          {!canMerge && (
            <div className="text-xs text-neutral-500">
              If it is the same customer, ask the Administrator or your manager to merge them.
            </div>
          )}
        </div>
      }
    />
  );
}
