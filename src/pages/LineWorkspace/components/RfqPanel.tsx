import { Alert, App, Modal, Skeleton, Table } from 'antd';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../../../components/Button';
import { Chip } from '../../../components/Chips';
import EmptyState from '../../../components/EmptyState';
import { RfqStatusChip } from '../../../components/rfq/RfqBits';
import { useApi } from '../../../hooks/useApi';
import rfqService, { RfqSummary } from '../../../services/rfq';
import { LineWorkspace } from '../../../services/types';
import { errorMessage, fmtDateTime, toTitleCase } from '../../../utils/format';
import { toast } from '../../../components/Toast';

/**
 * Creating the RFQ: the opportunity's own product form (its BimaSetu product → BK product → that product's form),
 * with no list to choose from. Creating it emails the customer the link and moves the line to Client Review.
 */
export function CreateRfqModal({
  line,
  open,
  onClose,
  onCreated,
}: {
  line: LineWorkspace;
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const { data, loading } = useApi(
    () => (open ? rfqService.list({ lineId: line.id }) : Promise.resolve(null)),
    [open, line.id],
  );
  const [busy, setBusy] = useState(false);
  const form = data?.form || null;

  const create = async () => {
    setBusy(true);
    try {
      const rfq = await rfqService.create(line.id);
      if (rfq.email?.sent)
        toast.success(
          `RFQ ${rfq.code} created · link emailed to ${rfq.emailTo}`,
        );
      else
        toast.warning(
          `RFQ ${rfq.code} created, but the link was not emailed${rfq.email?.reason ? ` (${rfq.email.reason})` : ''}. Copy it from the RFQ and share it.`,
        );
      onCreated();
      navigate(`/rfqs/${rfq.id}`, { state: { fromLine: line.id } });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Create the RFQ"
      onCancel={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary-neutral" onClick={onClose}>
            {form ? 'Cancel' : 'Close'}
          </Button>
          {form && (
            <Button variant="primary" loading={busy} onClick={create}>
              Create and email the link
            </Button>
          )}
        </div>
      }
    >
      {loading ? (
        <Skeleton active />
      ) : form ? (
        <div className="grid gap-3">
          <p className="m-0">
            This creates the <b>{form.name}</b> RFQ for{' '}
            {toTitleCase(line.accountName)}.
          </p>
          <p className="m-0 text-sm text-neutral-600">
            Answers the customer gave on other RFQs are prefilled. The customer
            gets a link by email
            {line.contact?.email ? ` (${line.contact.email})` : ''}; it never
            expires and needs no login.
          </p>
          {!line.contact?.email && (
            <Alert
              type="warning"
              showIcon
              message="This opportunity's contact has no email. The RFQ will be created; copy its link and share it."
            />
          )}
        </div>
      ) : (
        <Alert
          type="warning"
          showIcon
          message="This product has no RFQ form yet"
          description={
            data?.formProblem || 'Ask an Administrator to set up its RFQ form.'
          }
        />
      )}
    </Modal>
  );
}

/** The RFQ & quotes tab on a Non-DUA opportunity: its RFQs, and Create when there is none open. */
export function RfqPanel({
  line,
  onCreate,
}: {
  line: LineWorkspace;
  onCreate: () => void;
}) {
  const navigate = useNavigate();
  // the RFQ page's back link returns here in one step when it knows it came from this opportunity
  const openRfq = (rfqId: number) =>
    navigate(`/rfqs/${rfqId}`, { state: { fromLine: line.id } });
  const { data, loading, error } = useApi(
    () => rfqService.list({ lineId: line.id }),
    [line.id, line.version],
  );
  if (loading && !data) return <Skeleton active />;
  if (error) return <Alert type="error" message={errorMessage(error)} />;
  const rfqs = data?.rfqs || [];
  const canCreate =
    line.permissions.canAct &&
    line.stage === 3 &&
    line.route === 'NON_DUA' &&
    // QA 16: once the opportunity has an RFQ it is opened, never created again
    !rfqs.length;
  return (
    <div className="grid gap-3">
      {canCreate && (
        <div className="flex justify-end">
          <Button variant="primary" onClick={onCreate}>
            Create the RFQ
          </Button>
        </div>
      )}
      {!rfqs.length ? (
        <EmptyState
          title="No RFQ yet"
          body={
            line.stage === 3
              ? 'Create the product’s digital RFQ. The client fills and approves it from a link; you can co-fill it here.'
              : 'The RFQ is created from Details Captured.'
          }
        />
      ) : (
        <Table<RfqSummary>
          className="line-table-wrap"
          size="small"
          rowKey="id"
          pagination={false}
          dataSource={rfqs}
          onRow={(r) => ({
            onClick: () => openRfq(r.id),
            className: 'cursor-pointer',
          })}
          columns={[
            { title: 'RFQ', render: (_, r) => <b>{r.code}</b> },
            { title: 'Product', render: (_, r) => r.product.name },
            {
              title: 'Journey',
              render: (_, r) => <Chip>{r.journeyLabel}</Chip>,
            },
            {
              title: 'Status',
              render: (_, r) => (
                <RfqStatusChip status={r.status} label={r.statusLabel} />
              ),
            },
            {
              title: 'Version',
              render: (_, r) =>
                r.currentVersion ? `v${r.currentVersion}` : '-',
            },
            {
              title: 'Last saved',
              render: (_, r) =>
                r.lastSaved
                  ? `${r.lastSaved.by === 'CUSTOMER' ? 'Customer' : r.lastSaved.name} · ${fmtDateTime(r.lastSaved.at)}`
                  : '-',
            },
            {
              title: '',
              render: (_, r) => (
                <Button
                  size="sm"
                  variant="tertiary"
                  onClick={(e) => {
                    // the row is clickable too: one click, one history entry
                    e.stopPropagation();
                    openRfq(r.id);
                  }}
                >
                  Open
                </Button>
              ),
            },
          ]}
        />
      )}
    </div>
  );
}
