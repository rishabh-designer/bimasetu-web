import { Alert, Skeleton } from 'antd';
import { useParams } from 'react-router-dom';
import logo from '../../assets/brand/bimakavach-logo.svg';
import Button from '../../components/Button';
import { RfqErrorSummary, SaveLine } from '../../components/rfq/RfqBits';
import RfqFormView, { RfqReadOnly } from '../../components/rfq/RfqFormView';
import { fmtDateTime, toTitleCase } from '../../utils/format';
import { useCustomerRfq } from './operations';

/**
 * The customer's RFQ (opened from the emailed link; no login). The customer fills, co-fills with their RM, and is the
 * only one who can approve. After approval the form is read-only.
 */
export default function RfqPublicPage() {
  const token = useParams().token || '';
  const {
    rfq,
    loading,
    error,
    draft,
    approve,
    approving,
    banner,
    upload,
    openFile,
  } = useCustomerRfq(token);

  return (
    <div className="min-h-screen bg-shell">
      <header className="bg-primary-400 px-5 py-3 text-neutral-0">
        {/* Figma 1804:1129: the logo at one end, what this page is at the other */}
        <div className="mx-auto flex max-w-[820px] items-center justify-between gap-3">
          <img src={logo} width={179} height={20} alt="BimaKavach" />
          <div className="text-xs font-medium leading-[18px]">
            Request for quotation
          </div>
        </div>
      </header>
      <main className="mx-auto grid max-w-[820px] gap-5 px-4 py-6">
        {loading && !rfq && <Skeleton active paragraph={{ rows: 10 }} />}
        {error && !rfq && (
          <Alert
            type="error"
            showIcon
            message={
              error.status === 404
                ? 'This link is not valid'
                : 'Could not open the RFQ'
            }
            description={
              error.status === 404
                ? 'Check that you opened the full link from the email, or ask your relationship manager to send it again.'
                : error.message
            }
          />
        )}
        {rfq && (
          <>
            <div>
              <h1 className="m-0 text-2xl font-bold text-primary-400">
                {rfq.product.name} - RFQ
              </h1>
              <p className="m-0 mt-1 text-neutral-600">
                For {toTitleCase(rfq.account.name)}
                {rfq.code ? ` · ${rfq.code}` : ''}
              </p>
            </div>

            {rfq.status === 'APPROVED' && (
              <Alert
                type="success"
                showIcon
                message={`You approved this RFQ (version ${rfq.currentVersion}) on ${fmtDateTime(rfq.approvedAt)}.`}
                description="Thank you. Your relationship manager will take it from here. If something needs to change, ask them to reopen it."
              />
            )}
            {rfq.status === 'SENT' && (
              <Alert
                type="info"
                showIcon
                message="This RFQ has been sent on for quotes."
                description="It can no longer be changed. Below is what you approved."
              />
            )}
            {rfq.status === 'AWAITING_REAPPROVAL' && (
              <Alert
                type="warning"
                showIcon
                message="Your relationship manager changed this RFQ after you approved it."
                description="Please review the answers and approve it again."
              />
            )}
            {/* prefill notice (Figma 1804:1151) */}
            {rfq.journey !== 'new' &&
              rfq.permissions.canEdit &&
              Object.keys(rfq.prefill).length > 0 && (
                <div className="rounded-[12px] border-hairline border-solid border-side-caution-border bg-side-caution-subtle p-2 text-sm font-medium text-side-caution">
                  We've prefilled answers you gave us before. Check them - every
                  answer can be edited.
                </div>
              )}
            {banner?.kind === 'errors' && (
              <RfqErrorSummary
                errors={draft.errors}
                questions={draft.visible}
              />
            )}
            {banner?.kind === 'fail' && (
              <Alert type="error" showIcon message={banner.message} />
            )}

            {rfq.permissions.canEdit ? (
              <>
                <RfqFormView
                  productId={rfq.product.id}
                  productName={rfq.product.name}
                  questions={rfq.questions}
                  visible={draft.visible}
                  answers={draft.answers}
                  errors={draft.errors}
                  prefill={rfq.prefill}
                  onChange={draft.setAnswer}
                  onTouch={draft.touch}
                  onError={draft.setError}
                  onUpload={upload}
                  onOpenFile={openFile}
                />
                <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-between gap-3 border-0 border-t border-solid border-neutral-200 bg-shell px-4 py-3">
                  <SaveLine
                    state={draft.state}
                    lastSaved={draft.lastSaved}
                    saveError={draft.saveError}
                    viewer="CUSTOMER"
                  />
                  <div className="flex gap-2">
                    <Button
                      variant="secondary-neutral"
                      onClick={() => draft.saveNow()}
                    >
                      Save draft
                    </Button>
                    <Button
                      variant="primary"
                      loading={approving}
                      onClick={approve}
                    >
                      Approve and submit
                    </Button>
                  </div>
                </div>
              </>
            ) : rfq.approved ? (
              <RfqReadOnly
                productId={rfq.product.id}
                productName={rfq.product.name}
                questions={rfq.approved.questions}
                answers={rfq.approved.answers}
                onOpenFile={openFile}
              />
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
