import {
  ArrowLeftOutlined,
  CopyOutlined,
  MailOutlined,
} from '@ant-design/icons';
import { Alert, Checkbox, Descriptions, Modal, Skeleton, Tooltip } from 'antd';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import Button from '../../components/Button';
import Card from '../../components/Card';
import { Chip } from '../../components/Chips';
import PageHeader from '../../components/PageHeader';
import { RfqStatusChip, SaveLine } from '../../components/rfq/RfqBits';
import RfqFormView, { RfqReadOnly } from '../../components/rfq/RfqFormView';
import { fmtDateTime, toTitleCase } from '../../utils/format';
import { PlacementDetails } from '../../services/rfq';
import { useRfqWorkspace } from './operations';
import SendToPlacementModal from './SendToPlacementModal';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

function PlacementSummary({ p }: { p: PlacementDetails }) {
  const parts = [
    p.expectedPremium ? `Expected premium ${inr(p.expectedPremium)}` : null,
    p.targetPremium ? `Target premium ${inr(p.targetPremium)}` : null,
    p.insurers.length
      ? `Insurers: ${p.insurers.map((i) => i.name).join(', ')}`
      : null,
  ].filter(Boolean);
  if (!parts.length && !p.note) return <span>No details added</span>;
  return (
    <span className="flex flex-col gap-0.5">
      {parts.length > 0 && <span>{parts.join(' · ')}</span>}
      {p.note && (
        <span className="whitespace-pre-line text-neutral-600">{p.note}</span>
      )}
    </span>
  );
}

/**
 * The RM's RFQ (PRD "Filling, approval and status"). The RM co-fills the customer's draft but never approves; after
 * approval they can Send to Bima Placement or Edit (back to the customer for re-approval).
 */
export default function RfqWorkspacePage() {
  const id = Number(useParams().id);
  const op = useRfqWorkspace(id);
  const { rfq, draft } = op;
  const navigate = useNavigate();
  const location = useLocation();

  if (op.loading && !rfq) return <Skeleton active paragraph={{ rows: 12 }} />;
  if (op.error && !rfq)
    return (
      <Alert
        type="error"
        showIcon
        message="Could not load the RFQ"
        description={op.error.message}
      />
    );
  if (!rfq) return null;

  const p = rfq.permissions;
  // Back to the opportunity: step back in history when we came from it (so Chrome's Back stays one click too),
  // else go to it (a bookmarked or shared RFQ link)
  const cameFromLine =
    !!rfq.lineId &&
    (location.state as { fromLine?: number } | null)?.fromLine === rfq.lineId;
  const back = () =>
    cameFromLine ? navigate(-1) : navigate(`/opportunities/${rfq.lineId}`);
  return (
    <>
      {rfq.lineId && (
        <button
          type="button"
          onClick={back}
          className="mb-3 inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-sm font-semibold text-primary-400 hover:underline"
        >
          <ArrowLeftOutlined /> Back to opportunity
          {rfq.lineCode ? ` ${rfq.lineCode}` : ''}
        </button>
      )}
      <PageHeader
        title={rfq.code}
        subtitle={
          <span>
            {rfq.product.name} ·{' '}
            {rfq.account.id ? (
              <Link to={`/accounts/${rfq.account.id}`}>
                {toTitleCase(rfq.account.name)}
              </Link>
            ) : (
              toTitleCase(rfq.account.name)
            )}
            {rfq.lineId && (
              <>
                {' '}
                ·{' '}
                <Link to={`/opportunities/${rfq.lineId}`}>
                  {rfq.lineCode || 'Opportunity'}
                </Link>
              </>
            )}
          </span>
        }
        actions={
          <>
            <Button
              variant="secondary-neutral"
              loading={op.busy === 'pdf'}
              onClick={() => op.downloadPdf()}
            >
              Download PDF
            </Button>
            {p.canReopen && (
              <Button
                variant="secondary-neutral"
                loading={op.busy === 'reopen'}
                onClick={op.reopen}
              >
                Edit
              </Button>
            )}
            {rfq.status !== 'SENT' && (
              <Tooltip
                title={
                  rfq.status === 'AWAITING_REAPPROVAL'
                    ? 'Waiting for the customer to approve again'
                    : rfq.status === 'DRAFT'
                      ? 'The customer has not approved it yet'
                      : undefined
                }
              >
                <span>
                  <Button
                    variant="primary"
                    disabled={!p.canSend}
                    loading={op.busy === 'send'}
                    onClick={op.openSend}
                  >
                    Send to Bima Placement
                  </Button>
                </span>
              </Tooltip>
            )}
          </>
        }
      />

      <Card>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <RfqStatusChip status={rfq.status} label={rfq.statusLabel} />
          <Chip>{rfq.journeyLabel} journey</Chip>
          {rfq.currentVersion && (
            <Chip tone="green">Approved v{rfq.currentVersion}</Chip>
          )}
        </div>
        <Descriptions
          size="small"
          column={{ xs: 1, sm: 1, md: 1, lg: 1, xl: 2 }}
        >
          <Descriptions.Item label="Customer link">
            <span className="flex flex-wrap items-center gap-2">
              <code className="max-w-[340px] truncate text-xs">{rfq.link}</code>
              <Button
                size="sm"
                variant="tertiary"
                icon={<CopyOutlined />}
                onClick={op.copyLink}
              >
                Copy
              </Button>
            </span>
          </Descriptions.Item>
          <Descriptions.Item label="Emailed to">
            <span className="flex flex-wrap items-center gap-2">
              {rfq.emailTo || 'No email on file'}
              {rfq.emailSentAt
                ? ` · ${fmtDateTime(rfq.emailSentAt)}`
                : rfq.emailTo
                  ? ' · not sent yet'
                  : ''}
              {rfq.status !== 'SENT' && (
                <Button
                  size="sm"
                  variant="tertiary"
                  icon={<MailOutlined />}
                  loading={op.busy === 'email'}
                  onClick={op.resend}
                >
                  Email the link
                </Button>
              )}
            </span>
          </Descriptions.Item>
          <Descriptions.Item label="Created">
            {fmtDateTime(rfq.createdAt)}
            {rfq.createdByName ? ` · ${rfq.createdByName}` : ''}
          </Descriptions.Item>
          {rfq.sentAt && (
            <Descriptions.Item label="Sent to Bima Placement">
              {fmtDateTime(rfq.sentAt)}
              {rfq.sentByName ? ` · ${rfq.sentByName}` : ''}
            </Descriptions.Item>
          )}
          {rfq.placement && (
            <Descriptions.Item label="Sent for placement with" span={3}>
              <PlacementSummary p={rfq.placement} />
            </Descriptions.Item>
          )}
          <Descriptions.Item label="Versions">
            {rfq.versions.length ? (
              <span className="flex flex-wrap gap-2">
                {rfq.versions.map((v) => (
                  <button
                    key={v.version}
                    type="button"
                    className="cursor-pointer border-0 bg-transparent p-0 text-blue-600 underline"
                    onClick={() => op.openVersion(v.version)}
                    title={`Approved ${fmtDateTime(v.approvedAt)}`}
                  >
                    v{v.version}
                  </button>
                ))}
              </span>
            ) : (
              'None approved yet'
            )}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      {rfq.status === 'AWAITING_REAPPROVAL' && (
        <Alert
          className="mb-4"
          type="warning"
          showIcon
          message="Awaiting re-approval"
          description="Your edits are saved to the customer's draft. They must approve again before it can be sent to Bima Placement."
        />
      )}
      {rfq.status === 'APPROVED' && (
        <Alert
          className="mb-4"
          type="success"
          showIcon
          message={`The customer approved v${rfq.currentVersion} on ${fmtDateTime(rfq.approvedAt)}`}
          description="Send it to Bima Placement, or Edit it - the customer must then approve again."
        />
      )}

      <div className="mx-auto max-w-[820px]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          {p.canEdit ? (
            <SaveLine
              state={draft.state}
              lastSaved={draft.lastSaved}
              saveError={draft.saveError}
              viewer="RM"
            />
          ) : (
            <span className="text-sm text-neutral-500">
              Read-only - {rfq.statusLabel}
            </span>
          )}
          <div className="flex items-center gap-3">
            <Checkbox
              checked={op.showIds}
              onChange={(e) => op.setShowIds(e.target.checked)}
            >
              Show question IDs
            </Checkbox>
            {p.canEdit && (
              <Button
                size="sm"
                variant="secondary-neutral"
                onClick={() => draft.saveNow()}
              >
                Save draft
              </Button>
            )}
          </div>
        </div>
        <RfqFormView
          productId={rfq.product.id}
          productName={rfq.product.name}
          questions={rfq.questions}
          visible={draft.visible}
          answers={draft.answers}
          errors={draft.errors}
          prefill={rfq.prefill}
          readOnly={!p.canEdit}
          showIds={op.showIds}
          onChange={draft.setAnswer}
          onTouch={draft.touch}
          onError={draft.setError}
          onUpload={op.upload}
          onOpenFile={op.openFile}
        />
        {p.canEdit && (
          <p className="mt-4 text-sm text-neutral-500">
            Only the customer can approve the RFQ, from their link. Answers you
            enter here show on their link; if you both edit at once, the last
            save wins.
          </p>
        )}
      </div>

      <Modal
        open={!!op.versionView}
        onCancel={op.closeVersion}
        footer={null}
        width={880}
        title={
          op.versionView
            ? `Version ${op.versionView.version} · approved ${fmtDateTime(op.versionView.approvedAt)}`
            : ''
        }
      >
        {op.versionView && (
          <div className="mb-3 flex justify-end">
            <Button
              size="sm"
              variant="secondary-neutral"
              loading={op.busy === `pdf-${op.versionView.version}`}
              onClick={() =>
                op.versionView && op.downloadPdf(op.versionView.version)
              }
            >
              Download PDF
            </Button>
          </div>
        )}
        {op.versionView && (
          <RfqReadOnly
            productId={op.versionView.product.id}
            productName={op.versionView.product.name}
            questions={op.versionView.questions}
            answers={op.versionView.answers}
            onOpenFile={op.openFile}
            showIds={op.showIds}
          />
        )}
      </Modal>

      <SendToPlacementModal
        open={op.sendOpen}
        version={rfq.currentVersion}
        busy={op.busy === 'send'}
        onClose={op.closeSend}
        onSubmit={op.sendToPlacement}
      />
    </>
  );
}
