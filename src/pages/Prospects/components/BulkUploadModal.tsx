import { Alert, Modal, Table } from 'antd';
import { UploadField } from '../../../components/UploadField/UploadField';
import { useEffect } from 'react';
import Button from '../../../components/Button';
import { Chip } from '../../../components/Chips';
import { useAuth } from '../../../context/AuthContext';
import { useBulkUpload } from '../operations';

const TEMPLATE = [
  'Company name',
  'POC name',
  'POC number',
  'POC designation',
  'POC email',
  'Secondary POC name',
  'Secondary POC number',
  'Data source',
  'Renewal date',
  'Industry',
  'Product name',
  'Owner',
];

const SAMPLE = `${TEMPLATE.join(',')}
Ambika Packaging Pvt Ltd,Suresh Menon,9845012345,Director,suresh@ambikapack.in,,,Event,2027-02-28,Manufacturing,Fire & Special Perils,Arjun Mehta
Northstar Logistics,Gurpreet Singh,9815023456,Fleet head,,,,Database purchase,,Logistics,Marine Cargo,Sneha Kapoor
Kaveri Hospitality,,9886034567,GM,,,,Referral,,Other,Group Health,Rahul Bhatt
Silverline Infotech,Neha Batra,98110,CTO,neha@silverline.io,,,LinkedIn,,IT / ITES,Cyber Liability,Arjun Mehta
Prakash Engineering Works,Mohan Prakash,9822045678,Owner,,Lata Prakash,9822045679,Cold outreach,15-01-2027,Manufacturing,Workmen's Compensation,Rahul Bhatt
Ganga Agro Exports,Vijay Yadav,9935056789,Partner,vijay@gangaagro.com,,,Website,,Other,Marine Cargo,Sneha Kapoor`;

/** One row per prospect. The Owner column assigns rows for the ABM manager; an executive owns every row they upload. */
export default function BulkUploadModal({
  open,
  onClose,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const { user } = useAuth();
  const manager = user?.role === 'ABM_MGR' || user?.role === 'ADMIN';
  const op = useBulkUpload(() => {
    onDone();
    onClose();
  });
  useEffect(() => {
    if (open) op.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const pick = (f: File) => {
    const rd = new FileReader();
    rd.onload = () => op.load(f.name, String(rd.result || ''));
    rd.readAsText(f);
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([SAMPLE], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'abm_prospects_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Modal
      open={open}
      width={860}
      maskClosable={false}
      onCancel={onClose}
      destroyOnHidden
      title={
        <div>
          <div>Bulk upload prospects</div>
          <div className="text-xs font-normal text-neutral-500">
            {manager
              ? 'One row per prospect. The Owner column assigns each row to an ABM user.'
              : 'One row per prospect. Every row you upload is yours.'}
          </div>
        </div>
      }
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary-neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={op.busy}
            disabled={!op.preview || !op.preview.ok.length}
            onClick={op.commit}
          >
            {op.preview
              ? `Add ${op.preview.ok.length} prospect${op.preview.ok.length === 1 ? '' : 's'}`
              : 'Add prospects'}
          </Button>
        </div>
      }
    >
      {op.error && (
        <Alert className="mb-4" type="error" showIcon message={op.error} />
      )}
      {!op.preview ? (
        <>
          <div className="mb-2 text-sm font-semibold text-neutral-900">
            1 · Use the template
          </div>
          <div className="mb-1 text-xs text-neutral-600">
            <span className="font-semibold">Columns:</span>
            <br />
            {TEMPLATE.map((c) =>
              /^(Company name|POC number)$/.test(c) ||
              (c === 'Owner' && manager)
                ? `${c}*`
                : c,
            ).join(' | ')}
          </div>
          <div className="mb-3 text-xs text-error-600">
            CSV or Excel saved as CSV. * mandatory.{' '}
            {manager
              ? "Owner is an ABM user's name."
              : 'The Owner column is ignored on your uploads.'}{' '}
            Renewal date as YYYY-MM-DD or DD-MM-YYYY.
          </div>
          <Button size="sm" variant="secondary-neutral" onClick={download}>
            Download the template (with sample rows)
          </Button>
          <div className="mb-2 mt-5 text-sm font-semibold text-neutral-900">
            2 · Upload the filled file
          </div>
          <UploadField
            title="Choose a CSV file"
            hint="Valid rows are added; rows that fail come back in an error file."
            accept=".csv,text/csv"
            onFile={pick}
          />
          <div className="mt-3 rounded-lg border border-dashed border-neutral-300 p-3">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">
              Try it
            </div>
            <Button
              size="sm"
              variant="secondary"
              loading={op.busy}
              onClick={() => op.load('abm_prospects_sample.csv', SAMPLE)}
            >
              Upload the sample file (6 rows: 4 valid, 2 with errors)
            </Button>
          </div>
        </>
      ) : (
        <>
          <div className="mb-3 flex gap-6 text-sm">
            <span>
              Ready to add{' '}
              <b className="text-success-700">{op.preview.ok.length}</b>
            </span>
            <span>
              Failed <b className="text-error-700">{op.preview.bad.length}</b>
            </span>
            <span className="text-neutral-500">{op.file?.name}</span>
          </div>
          {op.preview.ok.length > 0 && (
            <Table
              className="line-table-wrap mb-4"
              size="small"
              rowKey="row"
              pagination={false}
              dataSource={op.preview.ok}
              columns={[
                {
                  title: 'Will be added to Prospect',
                  render: (_, r) => <b>{r.company}</b>,
                },
                {
                  title: 'POC',
                  render: (_, r) => `${r.pocName} · ${r.pocNumber}`,
                },
                { title: 'Product', render: (_, r) => r.productName || '-' },
                {
                  title: 'Owner',
                  render: (_, r) => <Chip>{r.ownerName}</Chip>,
                },
              ]}
            />
          )}
          {op.preview.bad.length > 0 && (
            <>
              <div className="mb-2 text-sm font-semibold text-error-700">
                Error file · fix these rows and upload them again
              </div>
              <Table
                className="line-table-wrap"
                size="small"
                rowKey="row"
                pagination={false}
                dataSource={op.preview.bad}
                columns={[
                  { title: 'Row', dataIndex: 'row', width: 60 },
                  { title: 'Company name', render: (_, r) => r.company || '-' },
                  { title: 'POC name', render: (_, r) => r.pocName || '-' },
                  { title: 'POC number', render: (_, r) => r.pocNumber || '-' },
                  {
                    title: 'Error',
                    render: (_, r) => (
                      <span className="text-error-700">{r.error}</span>
                    ),
                  },
                ]}
              />
            </>
          )}
          <Button
            className="mt-3"
            size="sm"
            variant="secondary-neutral"
            onClick={op.reset}
          >
            Upload a different file
          </Button>
        </>
      )}
    </Modal>
  );
}
