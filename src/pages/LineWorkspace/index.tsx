import {
  Alert,
  App,
  Descriptions,
  Modal,
  Segmented,
  Skeleton,
  Table,
  Tabs,
  Tooltip,
} from 'antd';
import { User } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import ActivityList from '../../components/ActivityList';
import { Avatar } from '../../components/Avatar';
import Button from '../../components/Button';
import {
  Chip,
  PriorityBadge,
  RouteChip,
  StatusChip,
  WaitingChip,
} from '../../components/Chips';
import EmptyState from '../../components/EmptyState';
import TaskList from '../../components/TaskList';
import lineService from '../../services/lines';
import mailService from '../../services/mail';
import {
  CommandResult,
  LineQuery,
  LineWorkspace,
  Quote,
} from '../../services/types';
import { errorMessage, fmtDate, fmtDateTime, inr } from '../../utils/format';
import {
  downloadAuthenticatedFile,
  openAuthenticatedFile,
} from '../../utils/getRestClient';
import CallModal from './components/CallModal';
import {
  InstantDetailsModal,
  InstantLinkModal,
  InstantSendModal,
  InstantSwitchModal,
} from './components/InstantModals';
import {
  AddTaskModal,
  OwnershipModal,
  StatusModal,
} from './components/ManageModals';
import MailTab from './components/MailTab';
import NextActionCard from './components/NextActionCard';
import PolicyCard from './components/PolicyCard';
import WebsiteQuoteBlock, {
  useWebsiteQuote,
  WebsiteProgress,
} from './components/WebsiteQuoteBlock';
import PaymentModal from './components/PaymentModal';
import {
  ConfirmPaymentModal,
  RaisePaymentModal,
  ReplyPaymentQueryModal,
} from './components/PaymentRequestModals';
import {
  AskOwnerModal,
  UploadPolicyCopyModal,
} from './components/PolicyCopyModals';
import VaatunCard from './components/VaatunCard';
import VaatunReviewModal from './components/VaatunReviewModal';
import {
  ConfirmModal,
  QcrModal,
  RaterQuotesModal,
} from './components/QuoteModals';
import RequirementModal from './components/RequirementModal';
import BkL1FormModal from './components/BkL1FormModal';
import { CreateRfqModal, RfqPanel } from './components/RfqPanel';
import FollowUpModal from './components/FollowUpModal';
import StageTrack from './components/StageTrack';
import QueriesTab, { ReplyQueryModal } from './components/QueriesTab';
import {
  RenewalBanner,
  RenewalChips,
  RenewalFetched,
} from './components/RenewalBlock';
import { usePageCrumbs } from '../../context/PageCrumbContext';
import { rememberOpportunity } from '../../components/SearchPalette';
import { useLineWorkspace } from './operations';
import SourceFields from '../../components/SourceFields';
import { applicableQuestions } from '../../utils/requirement';
import PlacementTab, {
  PlacementMandateModal,
  PlacementRevisionModal,
} from './components/PlacementTab';
import { toast } from '../../components/Toast';

/** The product-line workspace — the screen a sales executive lives in (PRD §4–5). */
export default function LineWorkspacePage() {
  const id = Number(useParams().id);
  const op = useLineWorkspace(id);
  const navigate = useNavigate();
  const { line } = op;
  // the top bar names the opportunity by its code, e.g. Opportunities / OP-21166
  usePageCrumbs(
    line
      ? [
          { label: line.accountName, to: `/accounts/${line.accountId}` },
          { label: line.code },
        ]
      : null,
  );
  // search lists the opportunities you opened last
  useEffect(() => {
    if (line) rememberOpportunity(line);
  }, [line]);
  // the QCR is recorded; a failed email says so (download the PDF and send it yourself)
  const qcrSent = (res: CommandResult | null) => {
    if (res?.warning) toast.warning(res.warning, 8000);
    return !!res;
  };
  // #70: a website lead keeps receiving its answers, drop-off point and priority for a little while after it arrives:
  // say so, and refresh by itself (not while a dialog is open) until it is complete or two minutes have passed
  const [now, setNow] = useState(() => Date.now());
  const syncing =
    !!line &&
    line.source === 'Website' &&
    line.status === 'OPEN' &&
    now - new Date(line.createdAt).getTime() < 120000 &&
    !(line.requirement?.progress?.complete && line.stage >= 3);
  useEffect(() => {
    if (!syncing) return;
    const t = setInterval(() => {
      setNow(Date.now());
      if (!op.open) op.reload();
    }, 4000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncing, line?.id, op.open]);
  // from Details Captured the work is on RFQ & quotes, so that is where the opportunity opens (feedback #8)
  const quoteStage = !!line && line.stage >= 3 && line.stage <= 11;
  const [tab, setTab] = useState<string>('overview');
  const [tabFor, setTabFor] = useState<number | null>(null);
  // the Post-payment Ops query being answered (Queries tab)
  const [replyTo, setReplyTo] = useState<LineQuery | null>(null);
  // Call now from the Tasks queue lands here with ?call=<task>
  const [params, setParams] = useSearchParams();
  const callParam = Number(params.get('call')) || null;
  useEffect(() => {
    if (line && callParam && line.permissions.canCall) {
      op.callOnTask(callParam);
      setParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [line?.id, callParam]);
  useEffect(() => {
    if (line && tabFor !== line.id) {
      // a desk's question or placement's mandate request waiting on this user: open on Queries
      const asked =
        (line.queries || []).some((q) => q.canReply) ||
        (line.permissions.canAct &&
          !!line.placementCase?.mandates?.some(
            (m) => m.status === 'REQUESTED' && m.rmAnswer !== 'CONSIDERING',
          ));
      setTab(asked ? 'queries' : quoteStage ? 'quotes' : 'overview');
      setTabFor(line.id);
    }
  }, [line, quoteStage, tabFor]);

  if (op.loading && !line) return <Skeleton active />;
  if (op.error)
    return <Alert type="error" showIcon message={op.error.message} />;
  if (!line) return null;
  const p = line.permissions;
  const replyQuery = (q: LineQuery) => {
    if (q.team === 'PAYMENT') op.setOpen('paymentReply');
    else setReplyTo(q);
  };
  // the Queries tab's actions on the next-action card; the rest run in operations
  const onAction = (code: string) => {
    if (code === 'OPEN_QUERIES') {
      setTab('queries');
      return;
    }
    // the client's email reply on the card (the email parser)
    if (code === 'OPEN_MAIL') {
      setTab('mail');
      return;
    }
    if (code === 'OPEN_MAIL_REVIEW') {
      navigate('/mail/reviews');
      return;
    }
    if (code === 'MAIL_STEP_DONE') {
      const inboundId = line.nextAction.mailInboundId;
      if (inboundId)
        mailService
          .stepDone(line.id, inboundId)
          .then(() => op.reload())
          .catch((e) => toast.error(errorMessage(e)));
      return;
    }
    if (code === 'REPLY_QUERY') {
      const q = (line.queries || []).find(
        (x) =>
          x.canReply && (x.team === 'POST_PAYMENT' || x.team === 'PLACEMENT'),
      );
      setTab('queries');
      if (q) setReplyTo(q);
      return;
    }
    op.doAction(code);
  };
  const waitingQueries =
    (line.queries || []).filter((q) => q.waiting).length +
    (line.placementCase?.mandates || []).filter((m) => m.status === 'REQUESTED')
      .length;
  // BimaEndorse's micro-nudge: a red dot on a tab that holds something waiting on you (hidden on the open tab)
  const nextCodes = line.nextAction.actions.map((a) => a.code);
  const nudge: Record<string, string | null> = {
    queries:
      (line.queries || []).some((q) => q.canReply) ||
      (p.canAct &&
        !!line.placementCase?.mandates?.some(
          (m) => m.status === 'REQUESTED' && m.rmAnswer !== 'CONSIDERING',
        )) ||
      nextCodes.some((c) => c === 'OPEN_QUERIES' || c === 'REPLY_QUERY')
        ? 'A question is waiting on your answer'
        : null,
    mail:
      line.clientMail?.status === 'PENDING' || nextCodes.includes('OPEN_MAIL')
        ? 'A client email is waiting for review'
        : null,
    quotes: line.quotesOutOfDate
      ? 'The prices went out of date when the requirement changed'
      : null,
    tasks: line.tasks.some(
      (t) => !t.doneAt && (t.state === 'OVERDUE' || t.state === 'ESCALATED'),
    )
      ? 'A task is overdue'
      : null,
  };
  const tabLabel = (key: string, text: string) => (
    <span className="flex items-center gap-1.5" title={nudge[key] || undefined}>
      {nudge[key] && <span className="bk-tab-dot" aria-label={nudge[key]!} />}
      {text}
    </span>
  );

  return (
    <>
      {/* Single row: left = title + chips (wraps below title on narrow); right = buttons + owner, always top-right */}
      <div className="mb-4 flex items-start gap-3">
        {/* Left: title + chip stack; chips wrap below title naturally when width is tight */}
        <div className="min-w-0 flex-1 flex flex-wrap items-center gap-2">
          <h1 className="m-0 text-d-xs-sb text-primary-400">{line.product}</h1>
          <StatusChip status={line.status} name={line.statusName} className="!text-sm" />
          <WaitingChip waitingOn={line.waitingOn} why={line.waitingOnWhy} />
          {line.accountProvisional ? (
            <Chip tone="amber" title="Identified but not yet KYC verified" className="!text-sm">
              <User size={12} className="shrink-0" />
              {line.accountName}
            </Chip>
          ) : (
            <span className="flex items-center gap-1 text-sm text-neutral-500">
              <User size={14} className="shrink-0 text-neutral-400" />
              {line.accountName}
            </span>
          )}
          <PriorityBadge priority={line.webPriority} />
          {line.renewal && <RenewalChips renewal={line.renewal} />}
          <RouteChip route={line.route} switched={line.routeSwitched} className="!text-sm" />
        </div>
        {/* Right: buttons + owner — shrink-0 keeps it on the right; items-start on parent keeps it top-aligned */}
        <div className="flex shrink-0 items-center gap-3">
          {p.canCall && (
            <span className="flex gap-2">
              <Button size="sm" onClick={() => op.doAction('CALL')}>
                {line.stage === 1 ? 'First call' : 'Call'}
              </Button>
              <Button
                size="sm"
                variant="secondary-neutral"
                onClick={() => op.doAction('LOG_CALL')}
              >
                Log a call
              </Button>
            </span>
          )}
          <span className="flex items-center gap-1.5 text-sm text-neutral-500">
            Owner
            <Tooltip title={<span className="text-[12px]">{line.ownerName}</span>}>
              <span><Avatar name={line.ownerName} size="sm" /></span>
            </Tooltip>
            {line.accountAbm && (
              <span className="flex items-center gap-1.5">
                · ABM
                <Tooltip title={<span className="text-[12px]">{line.accountAbm.name}{line.accountAbm.how ? ` · ${line.accountAbm.how}` : ''}</span>}>
                  <span><Avatar name={line.accountAbm.name} size="sm" /></span>
                </Tooltip>
              </span>
            )}
          </span>
        </div>
      </div>

      {/* Ikkat divider */}
      <div role="separator" aria-hidden className="ikkat-line my-5" />

      {/* Stepper */}
      <div className="mb-4">
        <StageTrack line={line} />
      </div>


      {p.readOnlyWhy && (
        <Alert
          className="mb-4"
          type="info"
          showIcon
          message={p.readOnlyWhy}
          action={
            p.canTakeOver ? (
              <Button size="sm" onClick={() => op.setOpen('takeOver')}>
                Take ownership
              </Button>
            ) : undefined
          }
        />
      )}

      {syncing && (
        <Alert
          className="mb-4"
          type="info"
          showIcon
          message="Syncing from website…"
          description="This lead arrived moments ago; its answers, drop-off point and priority are still coming in. The page refreshes by itself."
        />
      )}

      {line.webContact && p.canAct && (
        // #65: the customer typed other details on the website than the contact on file (same mobile)
        <Alert
          className="mb-4"
          type="warning"
          showIcon
          message={`Website details differ: ${line.webContact.name || '-'}, ${line.webContact.email || '-'}. Update contact?`}
          description={`On file: ${line.contact?.name || '-'}, ${line.contact?.email || '-'}`}
          action={
            <div className="flex flex-col gap-1">
              {(['UPDATE', 'ADD', 'KEEP'] as const).map((choice) => (
                <Button
                  key={choice}
                  size="sm"
                  variant={choice === 'UPDATE' ? 'primary' : 'secondary'}
                  onClick={() =>
                    op.run(
                      () =>
                        lineService.webContact(line.id, {
                          choice,
                          version: line.version,
                        }),
                      choice === 'UPDATE'
                        ? 'Contact updated from the website'
                        : choice === 'ADD'
                          ? 'Website contact added'
                          : 'Contact kept as it is',
                    )
                  }
                >
                  {choice === 'UPDATE'
                    ? 'Update contact'
                    : choice === 'ADD'
                      ? 'Add as new contact'
                      : 'Keep current'}
                </Button>
              ))}
            </div>
          }
        />
      )}

      {line.renewal && <RenewalBanner renewal={line.renewal} />}

      <div className="mb-6">
        <NextActionCard
          action={line.nextAction}
          canAct={
            p.canAct ||
            (line.status === 'TIME_PENDING' && p.canChangeStatus) ||
            // the Post-payment desk is not the owner: its upload / ask actions come already filtered by role
            !!line.policyCopy?.canUpload
          }
          busy={op.busy}
          onAction={onAction}
        />
      </div>

      {line.bkPolicyId ? (
        <PolicyCard lineId={line.id} bkPolicyId={line.bkPolicyId} />
      ) : null}
      {line.stage >= 12 && (
        <VaatunCard lineId={line.id} refreshKey={line.version} />
      )}

      <Tabs
          className="bk-tabs"
          activeKey={tab}
          onChange={setTab}
          items={[
            {
              key: 'overview',
              label: tabLabel('overview', 'Overview'),
              children: (
                <OverviewTab
                  line={line}
                  onEdit={() => op.doAction('EDIT_REQUIREMENT')}
                  onL2={() => op.setOpen('l2')}
                  onQuickCall={op.quickCall}
                />
              ),
            },
            {
              key: 'quotes',
              label: tabLabel('quotes', 'RFQ & Quotes'),
              children: (
                <QuotesTab line={line} onCreateRfq={() => op.setOpen('rfq')} />
              ),
            },
            {
              key: 'queries',
              label: tabLabel(
                'queries',
                waitingQueries ? `Queries(${waitingQueries})` : 'Queries',
              ),
              children: (
                <QueriesTab
                  line={line}
                  onReply={replyQuery}
                  onMandate={
                    p.canAct ? () => op.setOpen('placementMandate') : undefined
                  }
                />
              ),
            },
            {
              key: 'mail',
              label: tabLabel(
                'mail',
                line.clientMail?.status === 'PENDING'
                  ? 'Mail (Review)'
                  : 'Mail',
              ),
              children: (
                <MailTab
                  lineId={line.id}
                  canAct={p.canAct}
                  refreshKey={line.version}
                />
              ),
            },
            {
              key: 'placement',
              label: tabLabel('placement', 'Placement'),
              children: <PlacementTab line={line} />,
            },
            {
              key: 'activity',
              label: tabLabel('activity', 'Activity'),
              children: <ActivityTab line={line} />,
            },
            {
              key: 'tasks',
              label: tabLabel(
                'tasks',
                `Tasks(${line.tasks.filter((t) => !t.doneAt).length})`,
              ),
              children: (
                <>
                  {p.canAct && (
                    <div className="mb-3 flex justify-end">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => op.setOpen('task')}
                      >
                        Add a task
                      </Button>
                    </div>
                  )}
                  <TaskList
                    tasks={line.tasks}
                    emptyTitle="No tasks on this opportunity"
                    actions={(t) =>
                      !t.doneAt && p.canAct ? (
                        t.isCall ? (
                          <Button size="sm" onClick={() => op.callOnTask(t.id)}>
                            Call now
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="secondary-neutral"
                            onClick={() => op.completeTask(t.id)}
                          >
                            Mark done
                          </Button>
                        )
                      ) : null
                    }
                  />
                </>
              ),
            },
            {
              key: 'manage',
              label: tabLabel('manage', 'Manage'),
              children: <ManageTab line={line} onOpen={op.setOpen} />,
            },
          ]}
        />

      <CallModal
        line={line}
        open={op.open === 'call'}
        mode={op.callMode}
        taskId={op.callTaskId}
        busy={op.busy}
        onClose={op.close}
        onSubmit={async (payload) => {
          const res = await op.run(
            () => lineService.logCall(line.id, payload),
            'Call logged',
          );
          if (res?.openRequirement)
            setTimeout(() => op.setOpen('requirement'), 50);
          if (res?.limitReached) setTimeout(() => op.reload(), 0);
          return !!res && !res.openRequirement;
        }}
      />
      {/* a BK product's requirement is BK's own L1 form, drawn from BK's questions and saved in BK */}
      {/* the picked insurer's L2 questions, after a quote is picked — BK's L2 form, asked like L1 */}
      <BkL1FormModal
        level="L2"
        line={line}
        open={op.open === 'l2'}
        onClose={op.close}
        onSaved={(res: any) => {
          op.close();
          if (res?.line) op.setLine(res.line);
          (res?.l2Status === 'NO_QUOTE' ? toast.warning : toast.success)(
            res?.l2Status === 'NO_QUOTE'
              ? `Saved to BK · BK says these answers rule ${line.selectedInsurerName || 'the insurer'} out`
              : res?.l2Status === 'DONE'
                ? 'L2 answers saved to BK'
                : 'L2 answers saved to BK · some are still to answer',
          );
        }}
      />
      <BkL1FormModal
        line={line}
        open={op.open === 'requirement' && !!line.requirement.bkForm}
        onClose={op.close}
        onSaved={async (res: any) => {
          op.close();
          await op.reload();
          // QA #71: BK priced the saved answers and the route follows, as for a website lead
          const routed = res?.routeChanged
            ? ` · BK's pricing sets the route to ${res.routeChanged.route === 'DUA' ? 'DUA' : 'Non-DUA'}`
            : res?.rater
              ? ' · rater quotes refreshed from BK'
              : '';
          toast.success(
            (res?.moved
              ? 'Requirement captured in BK - moved to Details Captured'
              : res?.progress?.complete
                ? 'Requirement saved in BK'
                : `Saved in BK · ${res?.missing?.length || 0} required answers left`) +
              routed,
          );
          if (res?.moved || res?.routeChanged || res?.rater) setTab('quotes');
        }}
      />
      <RequirementModal
        line={line}
        open={op.open === 'requirement' && !line.requirement.bkForm}
        busy={op.busy}
        onClose={op.close}
        onSubmit={async (answers, targetPremium) => {
          const res = await op.run(
            () =>
              lineService.saveRequirement(line.id, {
                answers,
                targetPremium,
                version: line.version,
              }),
            'Requirement saved',
          );
          // captured → Details Captured: the next step is on RFQ & quotes (feedback #8)
          if (res?.moved) setTab('quotes');
          return !!res;
        }}
      />
      <RaterQuotesModal
        line={line}
        open={op.open === 'raterQuotes'}
        busy={op.busy}
        onClose={op.close}
        onSubmit={async (quotes) =>
          !!(await op.run(
            () => lineService.recordRaterQuotes(line.id, { quotes }),
            'Rater quotes recorded',
          ))
        }
      />
      <RaterQuotesModal
        line={line}
        manual
        open={op.open === 'manualQuotes'}
        busy={op.busy}
        onClose={op.close}
        onSubmit={async (quotes) =>
          !!(await op.run(
            () =>
              lineService.recordManualQuotes(line.id, {
                quotes: quotes.map(({ realtimeIssuance: _r, ...q }) => q),
                version: line.version,
              }),
            line.stage === 3
              ? 'Quotes entered - Quotes Received'
              : 'Quotes updated',
          ))
        }
      />
      <QcrModal
        line={line}
        open={op.open === 'qcr'}
        busy={op.busy}
        onClose={op.close}
        onSubmit={async (quoteIds, how, channel) =>
          qcrSent(
            await op.run(
              () => lineService.sendQcr(line.id, { quoteIds, how, channel }),
              'QCR sent',
            ),
          )
        }
      />
      <QcrModal
        more
        line={line}
        open={op.open === 'shareMore'}
        busy={op.busy}
        onClose={op.close}
        onSubmit={async (quoteIds, how, channel) =>
          qcrSent(
            await op.run(
              () =>
                lineService.shareMoreQuotes(line.id, {
                  quoteIds,
                  how,
                  channel,
                }),
              `${quoteIds.length} more ${quoteIds.length === 1 ? 'quote' : 'quotes'} shared`,
            ),
          )
        }
      />
      <PlacementRevisionModal
        line={line}
        open={op.open === 'placementRevision'}
        busy={op.busy}
        onClose={op.close}
        onSubmit={async (b) =>
          !!(await op.run(
            () =>
              lineService.placementRevision(line.id, {
                ...b,
                version: line.version,
              }),
            'Revision asked for - back with placement',
          ))
        }
      />
      <PlacementMandateModal
        line={line}
        open={op.open === 'placementMandate'}
        busy={op.busy}
        onClose={op.close}
        onSubmit={async (b) =>
          !!(await op.run(
            () =>
              lineService.placementMandate(line.id, {
                ...b,
                version: line.version,
              }),
            'Mandate answer recorded',
          ))
        }
      />
      <ConfirmModal
        line={line}
        open={op.open === 'confirm'}
        busy={op.busy}
        onClose={op.close}
        onSubmit={async (quoteId, branch) =>
          !!(await op.run(
            () =>
              lineService.confirm(
                line.id,
                quoteId,
                branch?.branch,
                branch?.vaatunBranchId,
              ),
            'Client confirmation recorded',
          ))
        }
      />
      <StatusModal
        line={line}
        open={op.open === 'status'}
        busy={op.busy}
        onClose={op.close}
        onSubmit={async (b) =>
          !!(await op.run(
            () => lineService.changeStatus(line.id, b),
            'Status changed',
          ))
        }
      />
      {(['reassign', 'takeOver', 'handBack'] as const).map((k) => (
        <OwnershipModal
          key={k}
          kind={k}
          line={line}
          open={op.open === k}
          busy={op.busy}
          onClose={op.close}
          onSubmit={async (b) =>
            !!(await op.run(
              () =>
                k === 'reassign'
                  ? lineService.reassign(line.id, b.toUserId!, b.reason)
                  : k === 'takeOver'
                    ? lineService.takeOver(line.id, b.reason)
                    : lineService.handBack(line.id, b.reason),
              'Owner changed',
            ))
          }
        />
      ))}
      <AddTaskModal
        open={op.open === 'task'}
        onClose={op.close}
        onSubmit={op.addTask}
      />
      <FollowUpModal
        line={line}
        about={op.followUpAbout}
        open={op.open === 'followUp'}
        busy={op.busy}
        onClose={op.close}
        onSubmit={op.followUp}
      />
      <CreateRfqModal
        line={line}
        open={op.open === 'rfq'}
        onClose={op.close}
        onCreated={() => {
          op.close();
          op.reload();
        }}
      />
      <Modal
        open={op.open === 'fetchRaterQuotes'}
        width={380}
        maskClosable={false}
        closable={false}
        style={{ top: '30vh' }}
        title="Get the rater's prices from BK?"
        footer={
          <div className="flex gap-2 justify-end">
            <Button variant="secondary-neutral" onClick={op.close}>
              Cancel
            </Button>
            <Button loading={op.busy} onClick={op.doFetchRaterQuotes}>
              Get prices
            </Button>
          </div>
        }
      >
        <p className="text-sm text-side-ink mb-2">
          BK prices the customer's latest L1 answers from the website, the same prices the website shows, and they replace this round's rater quotes. Insurers BK cannot price are recorded as declined; if none is priced, the line switches to Non-DUA.
        </p>
      </Modal>
      {line.policyCopy && (
        <>
          <UploadPolicyCopyModal
            line={line}
            open={op.open === 'policyCopyUpload'}
            busy={op.busy}
            onClose={op.close}
            run={op.run}
          />
          <AskOwnerModal
            line={line}
            open={op.open === 'policyCopyAsk'}
            busy={op.busy}
            onClose={op.close}
            onAsked={() => setTab('queries')}
            run={op.run}
          />
          <VaatunReviewModal
            lineId={line.id}
            version={line.version}
            mode={line.policyCopy.status === 'HELD' ? 'portal' : 'desk'}
            open={op.open === 'policyCopyCheck' || op.open === 'policyCopySend'}
            busy={op.busy}
            onClose={op.close}
            run={op.run}
          />
        </>
      )}
      {line.paymentDesk && (
        <>
          <RaisePaymentModal
            line={line}
            open={op.open === 'paymentRaise'}
            busy={op.busy}
            onClose={op.close}
            run={op.run}
          />
          <ReplyPaymentQueryModal
            line={line}
            open={op.open === 'paymentReply'}
            busy={op.busy}
            onClose={op.close}
            run={op.run}
          />
          <ConfirmPaymentModal
            line={line}
            open={op.open === 'paymentConfirm'}
            busy={op.busy}
            onClose={op.close}
            run={op.run}
          />
        </>
      )}
      <ReplyQueryModal
        line={line}
        query={replyTo}
        busy={op.busy}
        onClose={() => setReplyTo(null)}
        run={op.run}
      />
      <PaymentModal
        line={line}
        open={op.open === 'payment'}
        busy={op.busy}
        onClose={op.close}
        onRecorded={() => op.setOpen('policyCopySend')}
        run={op.run}
      />
      {line.instant && (
        <>
          {(
            [
              [
                'instantDetails',
                InstantDetailsModal,
                'details',
                'Issuance details captured',
              ],
              [
                'instantLink',
                InstantLinkModal,
                'link',
                'Payment link generated',
              ],
              ['instantSend', InstantSendModal, 'send', 'Payment link sent'],
              [
                'instantSwitch',
                InstantSwitchModal,
                'switch',
                'Switched to the Ops route',
              ],
            ] as const
          ).map(([key, M, step, done]) => (
            <M
              key={key}
              line={line}
              open={op.open === key}
              busy={op.busy}
              onClose={op.close}
              onLineChanged={op.reload}
              run={async (_s, body) => {
                // an insurer's refusal comes back as {error}: show it as an error (not "done"), with the line it left
                const res = await op.run(async () => {
                  const r = await lineService.instant(line.id, step, body);
                  if ((r as any).error) {
                    if (r.line) op.setLine(r.line);
                    throw {
                      message: `${line.instant?.insurerName || 'The insurer'} refused: ${(r as any).error}`,
                    };
                  }
                  // HDFC Ergo sent its own KYC page: no link yet — the window shows HDFC's link for the client
                  if ((r as any).kycLink) {
                    if (r.line) op.setLine(r.line);
                    throw {
                      message: `${line.instant?.insurerName || 'HDFC'} needs the client to complete KYC on HDFC's page first - share the KYC link, then make the payment link again`,
                    };
                  }
                  return r;
                }, done);
                return res;
              }}
            />
          ))}
        </>
      )}
    </>
  );
}

function OverviewTab({
  line,
  onEdit,
  onL2,
  onQuickCall,
}: {
  line: LineWorkspace;
  onEdit: () => void;
  onL2: () => void;
  onQuickCall: () => void;
}) {
  const { questions, answers, progress, locked, rows } = line.requirement;
  const visible = applicableQuestions(questions, (k) => answers[k]);
  // #64: on a BK product the Overview shows BK's form as the edit form does
  const bkRows = rows && rows.length ? rows : null;
  const words = (v: string | null) =>
    v === 'Y' ? 'Yes' : v === 'N' ? 'No' : v;
  return (
    <>
      {line.renewal && <RenewalFetched renewal={line.renewal} />}
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="m-0 text-sm-sb text-neutral-900">
              Requirement{' '}
              <span className="font-normal text-neutral-500">
                {progress.answered} of {progress.total} answered
              </span>
            </h3>
            {line.permissions.canAct && line.stage >= 2 && !locked && (
              <Button size="sm" variant="link" onClick={onEdit}>
                {progress.answered ? 'Edit' : 'Capture'}
              </Button>
            )}
          </div>
          {bkRows ? (
            <Descriptions column={1} size="small" bordered>
              {bkRows.map((r) => (
                <Descriptions.Item
                  key={r.id}
                  label={
                    <span style={{ paddingLeft: r.depth * 12 }}>
                      {r.depth ? '↳ ' : ''}
                      {r.label}
                    </span>
                  }
                >
                  {r.value !== null ? (
                    <span className="whitespace-pre-line">
                      {String(words(r.value))
                        .split(';')
                        .map((x) => x.trim())
                        .join('\n')}
                    </span>
                  ) : (
                    <span className="text-warning-600">
                      {r.required ? 'Not answered' : 'Not answered (optional)'}
                    </span>
                  )}
                </Descriptions.Item>
              ))}
              {line.targetPremium && (
                <Descriptions.Item label="Target premium">
                  {inr(line.targetPremium)}
                </Descriptions.Item>
              )}
            </Descriptions>
          ) : visible.length ? (
            <Descriptions column={1} size="small" bordered>
              {visible.map((q) => (
                <Descriptions.Item key={q.key} label={q.label}>
                  {q.kind === 'YN' && answers[q.key] === 'Y' ? (
                    'Yes'
                  ) : q.kind === 'YN' && answers[q.key] === 'N' ? (
                    'No'
                  ) : answers[q.key] ? (
                    // composite answers (WC workers, project values) are several lines
                    <span className="whitespace-pre-line">
                      {q.kind === 'COUNTS'
                        ? String(answers[q.key])
                            .split(';')
                            .map((x) => x.trim())
                            .join('\n')
                        : answers[q.key]}
                    </span>
                  ) : (
                    <span className="text-warning-600">Not answered</span>
                  )}
                </Descriptions.Item>
              ))}
              {line.targetPremium && (
                <Descriptions.Item label="Target premium">
                  {inr(line.targetPremium)}
                </Descriptions.Item>
              )}
            </Descriptions>
          ) : (
            <EmptyState
              title={
                progress.configured
                  ? 'Not captured yet'
                  : 'No question set configured for this product'
              }
            />
          )}
        </div>
        <div>
          <h3 className="m-0 mb-2 text-sm-sb text-neutral-900">Details</h3>
          <Descriptions column={1} size="small" bordered>
            <Descriptions.Item label="Contact on this opportunity">
              {line.contact
                ? `${line.contact.name} · ${[line.contact.mobile, line.contact.email].filter(Boolean).join(' · ')}`
                : '-'}
              {line.contact?.mobile && line.permissions.canAct && (
                <Button
                  size="sm"
                  variant="link"
                  className="ml-2"
                  title="Click-to-call, on the activity - no outcome, no task closed or created"
                  onClick={onQuickCall}
                >
                  Quick call
                </Button>
              )}
            </Descriptions.Item>
            <Descriptions.Item label="Business type">
              {line.businessType === 'FRESH'
                ? 'Fresh'
                : line.businessType === 'RENEWAL'
                  ? 'Renewal'
                  : 'Market rollover'}
            </Descriptions.Item>
            <Descriptions.Item label="Source">
              {line.source || '-'}
            </Descriptions.Item>
            {(line.opportunitySource || !!line.revisitCount) && (
              <Descriptions.Item label="Opportunity source">
                <SourceFields value={line.opportunitySource} />
                {!!line.revisitCount && (
                  <div className="text-xs text-neutral-500">
                    Revisited {line.revisitCount}{' '}
                    {line.revisitCount === 1 ? 'time' : 'times'}
                    {line.lastRevisitAt
                      ? ` · last ${fmtDateTime(line.lastRevisitAt)}`
                      : ''}{' '}
                    · the customer enquired again for this product; this
                    opportunity keeps its own source
                  </div>
                )}
              </Descriptions.Item>
            )}
            <Descriptions.Item label="Route">
              {line.route
                ? line.route === 'DUA'
                  ? 'DUA - rater-priced'
                  : 'Non-DUA - placement'
                : 'Decided when the requirement is captured'}
              {line.routeSwitchReason && (
                <div className="text-xs text-neutral-500">
                  {line.routeSwitchReason}
                </div>
              )}
            </Descriptions.Item>
            <Descriptions.Item label="Calls">
              {line.callCount} calls · {line.attemptCount} no-connect attempts
              {line.everConnected ? ' · reached' : ''}
              {line.missedCalls > 0
                ? ` · ${line.missedCalls} missed since the last connected call`
                : ''}
            </Descriptions.Item>
            {(line.confirmedPremium || line.selectedInsurerName) && (
              <Descriptions.Item label="Insurer (latest)">
                {line.selectedInsurerName || '-'}
                {line.confirmedPremium
                  ? ` · ${inr(line.confirmedPremium)} excl. GST`
                  : ''}
                {line.insurerBranch ? ` · ${line.insurerBranch}` : ''}
                {line.purchaseRoute && (
                  <div className="text-xs text-neutral-500">
                    {line.purchaseRoute === 'INSTANT'
                      ? `Instant purchase - ${line.selectedInsurerName}’s own payment link, no payment ticket`
                      : 'Payment through payment ops'}
                    {line.instant?.policyNumber
                      ? ` · policy ${line.instant.policyNumber}`
                      : ''}
                  </div>
                )}
              </Descriptions.Item>
            )}
            {line.l2Status && line.l2Status !== 'NONE' && (
              <Descriptions.Item label="L2 questions">
                {line.l2Status === 'DONE' ? (
                  <Chip tone="green">Answered</Chip>
                ) : line.l2Status === 'NO_QUOTE' ? (
                  <Chip tone="red">Insurer ruled out</Chip>
                ) : (
                  <Chip tone="amber">To answer</Chip>
                )}{' '}
                <Button variant="link-neutral" onClick={onL2}>
                  {line.l2Status === 'PENDING' ? 'Answer' : 'View'}{' '}
                  {line.selectedInsurerName || 'the insurer'}'s L2 answers
                </Button>
                <div className="text-xs text-neutral-500">
                  BK's L2 form for the picked quote · kept in BK
                </div>
              </Descriptions.Item>
            )}
            <Descriptions.Item label="In stage since">
              {fmtDateTime(line.stageEnteredAt)}
            </Descriptions.Item>
            <Descriptions.Item label="Created">
              {fmtDate(line.createdAt)}
            </Descriptions.Item>
          </Descriptions>
        </div>
      </div>
    </>
  );
}

/** QA: View (new tab) and Download of the PDF BK made for a rater quote. */
function QuotePdfLinks({ lineId, quote }: { lineId: number; quote: Quote }) {
  const [busy, setBusy] = useState<'view' | 'download' | null>(null);
  const go = async (how: 'view' | 'download') => {
    setBusy(how);
    try {
      if (how === 'view')
        await openAuthenticatedFile(lineService.quotePdfUrl(lineId, quote.id));
      else
        await downloadAuthenticatedFile(
          lineService.quotePdfUrl(lineId, quote.id, true),
          `${quote.insurerName}-quote`,
        );
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };
  return (
    <span className="whitespace-nowrap">
      <a onClick={() => !busy && go('view')}>
        {busy === 'view' ? 'Opening…' : 'View'}
      </a>
      <span className="mx-1 text-neutral-300">|</span>
      <a onClick={() => !busy && go('download')}>
        {busy === 'download' ? 'Saving…' : 'Download'}
      </a>
    </span>
  );
}

/** View or download the QCR PDF BimaSetu sent (BK's quote comparison report). */
function QcrPdfLinks({
  lineId,
  qcrId,
  fileName,
}: {
  lineId: number;
  qcrId: number;
  fileName: string;
}) {
  const [busy, setBusy] = useState<'view' | 'download' | null>(null);
  const go = async (how: 'view' | 'download') => {
    setBusy(how);
    try {
      if (how === 'view')
        await openAuthenticatedFile(lineService.qcrPdfUrl(lineId, qcrId));
      else
        await downloadAuthenticatedFile(
          lineService.qcrPdfUrl(lineId, qcrId, true),
          fileName,
        );
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };
  return (
    <span className="whitespace-nowrap">
      <a onClick={() => !busy && go('view')}>
        {busy === 'view' ? 'Opening…' : 'View PDF'}
      </a>
      <span className="mx-1 text-neutral-300">|</span>
      <a onClick={() => !busy && go('download')}>
        {busy === 'download' ? 'Saving…' : 'Download'}
      </a>
    </span>
  );
}

/** Placement's QCR (the file placement released), through its signed link. */
function PlacementQcrLink({
  lineId,
  qcrId,
}: {
  lineId: number;
  qcrId: number;
}) {
  const [busy, setBusy] = useState(false);
  const open = async () => {
    setBusy(true);
    try {
      const res = await lineService.placementQcrFile(lineId, qcrId);
      window.open((res as any).url, '_blank', 'noopener');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <a onClick={() => !busy && open()}>
      {busy ? 'Opening…' : "Placement's QCR"}
    </a>
  );
}

function QuotesTab({
  line,
  onCreateRfq,
}: {
  line: LineWorkspace;
  onCreateRfq: () => void;
}) {
  // what the customer saw and picked on BK's website, read from BK (QA: which insurers, and which one was chosen):
  // a column of the one quote table, or its own table only when BimaSetu has no quotes (bought on the website)
  // QA 22: a renewal shows its RFQ and placement's quotes only, not last year's website price table
  const renewal = !!line.renewal;
  const wq = useWebsiteQuote(line.id, line.stage, renewal);
  const website = renewal ? null : (
    <WebsiteQuoteBlock data={wq.data} failed={wq.failed} />
  );
  const quotes = renewal
    ? line.quotes.filter((q) => q.source !== 'RATER')
    : line.quotes;
  const onWebsite = (insurerId: number) =>
    wq.data?.items.find((i) => i.insurerId === insurerId) || null;
  const nonDua = line.route === 'NON_DUA';
  if (nonDua && !quotes.length) {
    return (
      <>
        {website}
        <RfqPanel line={line} onCreate={onCreateRfq} />
      </>
    );
  }
  if (!quotes.length)
    return (
      <>
        {website}
        <EmptyState
          title="No quotes yet"
          body="On a DUA line the rater's prices appear here at Details Captured."
        />
      </>
    );
  const hasInstant = quotes.some((q) => q.realtimeIssuance);
  const showWebsite = !!wq.data?.items.some((i) => i.progress || i.selected);
  return (
    <>
      {nonDua && (
        <>
          <RfqPanel line={line} onCreate={onCreateRfq} />
          <h3 className="mb-2 mt-6 text-sm-sb text-neutral-900">
            {quotes.some((q) => q.source === 'MANUAL')
              ? 'Quotes'
              : 'Quotes from placement'}
          </h3>
        </>
      )}
      <Table<Quote>
        className="line-table-wrap"
        size="small"
        rowKey="id"
        pagination={false}
        dataSource={quotes}
        columns={[
          { title: 'Round', dataIndex: 'round', width: 70 },
          {
            title: 'Insurer',
            render: (_, q) => (
              <span>
                {q.insurerName}{' '}
                {hasInstant &&
                  q.status === 'QUOTED' &&
                  (q.realtimeIssuance ? (
                    <Chip tone="violet">Instant issuance</Chip>
                  ) : (
                    <Chip>Assisted issuance</Chip>
                  ))}
              </span>
            ),
          },
          {
            title: 'Premium (excl. GST)',
            render: (_, q) => inr(q.premium),
          },
          {
            title: 'With 18% GST',
            render: (_, q) =>
              q.totalPremium ? (
                <span>
                  <b>{inr(q.totalPremium)}</b>
                  <span className="ml-1 text-xs text-neutral-500">
                    (GST {inr(q.gst)})
                  </span>
                </span>
              ) : (
                '-'
              ),
          },
          {
            title: 'Status',
            render: (_, q) => (
              <Chip
                tone={
                  q.status === 'SELECTED'
                    ? 'green'
                    : q.status === 'QUOTED'
                      ? q.expired
                        ? 'red'
                        : 'blue'
                      : 'neutral'
                }
              >
                {q.status === 'QUOTED' && q.expired
                  ? 'Expired'
                  : q.status.charAt(0) + q.status.slice(1).toLowerCase()}
              </Chip>
            ),
          },
          ...(showWebsite
            ? [
                {
                  title: 'On the website',
                  render: (_: any, q: Quote) => (
                    <WebsiteProgress item={onWebsite(q.insurerId)} />
                  ),
                },
              ]
            : []),
          {
            title: '',
            render: (_, q) =>
              q.outOfDate ? (
                <Chip tone="red">Out of date · details changed</Chip>
              ) : null,
          },
          {
            title: 'Valid until',
            render: (_, q) =>
              q.status === 'DECLINED'
                ? q.declineReason || '-'
                : fmtDate(q.validUntil),
          },
          nonDua
            ? { title: 'Terms', render: (_: any, q: Quote) => q.terms || '-' }
            : { title: 'CSR', dataIndex: 'claimSettlementRatio' },
          // the quote's file: BK's quote PDF for a rater quote, the insurer's file placement received for a Non-DUA one
          ...(quotes.some((q) => q.quoteFile)
            ? [
                {
                  title: 'Quote file',
                  render: (_: any, q: Quote) =>
                    q.quoteFile ? (
                      <QuotePdfLinks lineId={line.id} quote={q} />
                    ) : (
                      '-'
                    ),
                },
              ]
            : []),
        ]}
      />
      <h3 className="mb-2 mt-6 text-sm-sb text-neutral-900">QCRs</h3>
      {line.qcrs.length ? (
        line.qcrs.map((q) => (
          <div
            key={`${q.version}-${q.shareNo}`}
            className="border-b border-neutral-100 py-2 text-sm"
          >
            QCR v{q.version}
            {q.shareNo > 1 ? ` · share ${q.shareNo}` : ''} · {q.quoteIds.length}{' '}
            {q.shareNo > 1 ? 'more ' : ''}quotes ·{' '}
            {q.sentHow === 'HAND'
              ? `shared by hand via ${q.channel}`
              : 'emailed'}{' '}
            · {q.sentByName} · {fmtDateTime(q.sentAt)}
            {q.emailError && (
              <>
                {' '}
                <Chip tone="red">Email did not go</Chip>
              </>
            )}
            {q.fileName ? (
              <>
                {' · '}
                <QcrPdfLinks
                  lineId={line.id}
                  qcrId={q.id}
                  fileName={q.fileName}
                />
              </>
            ) : q.placementQcrId ? (
              <>
                {' · '}
                <PlacementQcrLink lineId={line.id} qcrId={q.placementQcrId} />
              </>
            ) : null}
          </div>
        ))
      ) : (
        <EmptyState title="No QCR sent yet" />
      )}
    </>
  );
}

const FILTERS = [
  { label: 'All', value: '' },
  { label: 'Calls', value: 'call' },
  { label: 'Stage', value: 'stage' },
  { label: 'Ownership', value: 'ownership' },
  { label: 'System', value: 'sys' },
];

function ActivityTab({ line }: { line: LineWorkspace }) {
  const [kind, setKind] = useState('');
  const items = useMemo(
    () => (kind ? line.activity.filter((a) => a.kind === kind) : line.activity),
    [line, kind],
  );
  return (
    <>
      <Segmented
        className="mb-3"
        options={FILTERS}
        value={kind}
        onChange={(v) => setKind(v as string)}
      />
      <ActivityList items={items} />
    </>
  );
}

function ManageTab({
  line,
  onOpen,
}: {
  line: LineWorkspace;
  onOpen: (k: any) => void;
}) {
  const p = line.permissions;
  const rows = [
    {
      show: p.canChangeStatus && line.status === 'OPEN',
      title: 'Change status',
      desc: 'Time Pending, Lost, No Appetite, Disqualified or Withdrawn.',
      key: 'status',
    },
    {
      show: p.canReassign,
      title: 'Reassign this opportunity',
      desc: 'Moves it and its open tasks to someone in your team.',
      key: 'reassign',
    },
    {
      show: p.canTakeOver,
      title: 'Take ownership',
      desc: `Act on it yourself while ${line.ownerName} is away.`,
      key: 'takeOver',
    },
    {
      show: p.canHandBack,
      title: `Hand back to ${line.previousOwnerName}`,
      desc: 'The trail shows the round trip.',
      key: 'handBack',
    },
  ].filter((r) => r.show);
  if (!rows.length)
    return (
      <EmptyState title="Nothing to manage" body={p.readOnlyWhy || undefined} />
    );
  return (
    <div className="divide-y divide-neutral-100">
      {rows.map((r) => (
        <div key={r.key} className="flex items-center justify-between py-3">
          <div>
            <div className="text-sm font-medium text-neutral-900">
              {r.title}
            </div>
            <div className="text-xs text-neutral-500">{r.desc}</div>
          </div>
          <Button
            size="sm"
            variant="secondary-neutral"
            onClick={() => onOpen(r.key)}
          >
            {r.title.split(' ')[0]}
          </Button>
        </div>
      ))}
    </div>
  );
}
