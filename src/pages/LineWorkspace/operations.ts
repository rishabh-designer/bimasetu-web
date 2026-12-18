import { App, Input } from 'antd';
import { createElement, useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApi } from '../../hooks/useApi';
import lineService from '../../services/lines';
import taskService from '../../services/tasks';
import { CommandResult } from '../../services/types';
import { FollowUpPayload } from './components/FollowUpModal';
import { errorMessage, plural } from '../../utils/format';
import { announceProgress } from '../../lib/progress';
import { toast } from '../../components/Toast';
import { FieldTextarea } from '../../components/FieldInput';

export type ModalKey =
  | 'call'
  | 'requirement'
  | 'l2'
  | 'raterQuotes'
  | 'manualQuotes'
  | 'qcr'
  | 'shareMore'
  | 'placementRevision'
  | 'placementMandate'
  | 'confirm'
  | 'status'
  | 'reassign'
  | 'takeOver'
  | 'handBack'
  | 'task'
  | 'payment'
  | 'instantDetails'
  | 'instantLink'
  | 'instantSend'
  | 'instantSwitch'
  | 'policyCopyUpload'
  | 'paymentRaise'
  | 'paymentReply'
  | 'paymentConfirm'
  | 'policyCopyAsk'
  | 'policyCopyCheck'
  | 'policyCopySend'
  | 'rfq'
  | 'followUp'
  | 'fetchRaterQuotes'
  | null;

/**
 * Everything the product-line workspace does: load the line, run commands (each
 * returns the refreshed line), and drive which modal is open. index.tsx only renders.
 */
export function useLineWorkspace(id: number) {
  const { modal } = App.useApp();
  const navigate = useNavigate();
  const {
    data: line,
    loading,
    error,
    reload,
    setData,
  } = useApi(() => lineService.get(id), [id]);
  const [open, setOpen] = useState<ModalKey>(null);
  const [callMode, setCallMode] = useState<'CLICK_TO_CALL' | 'MANUAL'>(
    'CLICK_TO_CALL',
  );
  const [callTaskId, setCallTaskId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [followUpAbout, setFollowUpAbout] = useState<'QUOTES' | 'RFQ'>(
    'QUOTES',
  );

  /** Runs a command; on success swaps in the refreshed line and reports created tasks. */
  const run = useCallback(
    async (fn: () => Promise<CommandResult>, success: string) => {
      setBusy(true);
      try {
        const res = await fn();
        // NetraBot cheers when the line moves on: a nod for a stage forward, a celebration for a win
        if (res.line?.status === 'WON' && line?.status !== 'WON')
          announceProgress('big');
        else if (line && res.line && res.line.stage > line.stage)
          announceProgress('small');
        setData(res.line);
        const extra = res.tasksCreated?.length
          ? ` · ${plural(res.tasksCreated.length, 'task')} created`
          : '';
        toast.success(success + extra);
        return res;
      } catch (e: any) {
        toast.error(errorMessage(e));
        if (e?.code === 'VERSION_CONFLICT') await reload();
        return null;
      } finally {
        setBusy(false);
      }
    },
    [line, reload, setData],
  );

  const doAction = (code: string) => {
    if (!line) return;
    switch (code) {
      case 'CALL':
        setCallTaskId(null);
        setCallMode('CLICK_TO_CALL');
        setOpen('call');
        break;
      case 'LOG_CALL':
        setCallTaskId(null);
        setCallMode('MANUAL');
        setOpen('call');
        break;
      case 'INSTANT_DETAILS':
        setOpen('instantDetails');
        break;
      case 'INSTANT_LINK':
        setOpen('instantLink');
        break;
      case 'INSTANT_SEND':
        setOpen('instantSend');
        break;
      case 'INSTANT_SWITCH':
        setOpen('instantSwitch');
        break;
      case 'INSTANT_SIMULATE_PAYMENT':
        modal.confirm({
          closable: true,
          title: 'Simulate the insurer’s payment?',
          content:
            'Sandbox only: stands in for the insurer’s payment callback. The opportunity moves to Payment Completed, the RM and ABM are assigned, and the insurer returns the policy number.',
          okText: 'Simulate payment',
          onOk: () =>
            run(
              () =>
                lineService.instant(line.id, 'simulate-payment', {
                  version: line.version,
                }),
              'Payment detected from the insurer - Payment Completed',
            ),
        });
        break;
      case 'INSTANT_SHARE':
        modal.confirm({
          closable: true,
          title: 'Share the policy copy?',
          content: `Sends the policy copy and tax invoice ${line.instant?.insurerName || 'the insurer'} issued to ${line.contact?.name || 'the client'}, and closes the line - no QC and no post-purchase ticket.`,
          okText: 'Share policy copy',
          onOk: () =>
            run(
              () =>
                lineService.instant(line.id, 'share', {
                  version: line.version,
                }),
              'Policy copy shared - Issued',
            ),
        });
        break;
      case 'SKIP_L1':
        // QA 20: no L1 questions for the product: Details Captured (Non-DUA), then the RFQ opens
        run(
          () => lineService.saveRequirement(line.id, { answers: {}, version: line.version }),
          'L1 skipped - Details Captured (Non-DUA)',
        ).then((res) => {
          if (res) setOpen('rfq');
        });
        break;
      case 'CAPTURE_REQUIREMENT':
      case 'EDIT_REQUIREMENT':
        setOpen('requirement');
        break;
      case 'MANUAL_QUOTES':
        setOpen('manualQuotes');
        break;
      case 'RECORD_RATER_QUOTES':
        setOpen('raterQuotes');
        break;
      case 'FETCH_RATER_QUOTES':
        setOpen('fetchRaterQuotes');
        break;
      case 'SEND_QCR':
        setOpen('qcr');
        break;
      case 'PLACEMENT_REVISION':
        setOpen('placementRevision');
        break;
      case 'PLACEMENT_MANDATE':
        setOpen('placementMandate');
        break;
      case 'SHARE_MORE_QUOTES':
        setOpen('shareMore');
        break;
      case 'RECORD_CONFIRMATION':
        setOpen('confirm');
        break;
      case 'REQUOTE': {
        // QA: the L1 details changed after the QCR went out: a new round, then the L1 form opens
        let reason = '';
        modal.confirm({
          closable: true,
          title: 'Change details and re-quote?',
          width: 520,
          content: createElement(
            'div',
            null,
            createElement(
              'p',
              { className: 'mt-0 text-sm text-neutral-600' },
              `The quotes on QCR v${line.quoteRound} are set aside and the opportunity goes back to Details Captured. ` +
                'Edit the L1 details next: BK prices them again and the route is decided again - DUA gets fresh quotes ' +
                `for QCR v${line.quoteRound + 1}; not priced goes the Non-DUA way.`,
            ),
            createElement(FieldTextarea, {
              rows: 3,
              maxLength: 500,
              placeholder: 'What changed (e.g. workers 40 → 60)',
              onChange: (e: any) => (reason = e.target.value),
            }),
          ),
          okText: 'Re-quote and edit the details',
          onOk: async () => {
            if (!reason.trim()) {
              toast.error('Say what changed');
              throw new Error('reason');
            }
            const res = await run(
              () => lineService.requote(line.id, reason.trim(), line.version),
              'Re-quote started · edit the L1 details',
            );
            if (res) setOpen('requirement');
          },
        });
        break;
      }
      case 'CLIENT_REJECTED_ALL':
        modal.confirm({
          closable: true,
          title: 'The client rejected every quote?',
          content:
            'The line switches to the Non-DUA route (RFQ and placement) and goes back to Details Captured. This switch is one-way.',
          okText: 'Yes, switch to Non-DUA',
          onOk: () =>
            run(() => lineService.rejectAll(line.id), 'Switched to Non-DUA'),
        });
        break;
      case 'RESUME':
        run(
          () => lineService.resume(line.id),
          'Resumed - the stage never moved',
        );
        break;
      case 'UPLOAD_POLICY_COPY':
        setOpen('policyCopyUpload');
        break;
      case 'ASK_OWNER':
        setOpen('policyCopyAsk');
        break;
      case 'CHECK_POLICY_COPY':
        setOpen('policyCopyCheck');
        break;
      case 'RECORD_PAYMENT':
        setOpen('payment');
        break;
      case 'SEND_POLICY_COPY':
        setOpen('policyCopySend');
        break;
      case 'RAISE_PAYMENT_REQUEST':
        setOpen('paymentRaise');
        break;
      case 'REPLY_PAYMENT_QUERY':
        setOpen('paymentReply');
        break;
      case 'CONFIRM_PAYMENT':
        setOpen('paymentConfirm');
        break;
      case 'REGENERATE_PAYMENT_LINK':
        modal.confirm({
          closable: true,
          title: 'Ask Payment Ops for a new payment link?',
          content:
            'The same request goes back to Payment Ops and the opportunity back to Purchase Requested. The earlier link stays in the history.',
          okText: 'Regenerate payment link',
          onOk: () =>
            run(
              () => lineService.paymentRequest(line.id, 'regenerate', { version: line.version }),
              'Back with Payment Ops for a new link',
            ),
        });
        break;
      case 'ADVANCE_POST': {
        const label =
          line.nextAction.actions.find((a) => a.code === 'ADVANCE_POST')
            ?.label || 'Move on';
        modal.confirm({
          closable: true,
          title: `${label}?`,
          content:
            'Recorded from the dashboard until issuance tickets arrive. The opportunity moves to the next post-purchase stage.',
          okText: label,
          onOk: () => run(() => lineService.advancePostSales(line.id), label),
        });
        break;
      }
      case 'GET_VERIFIED':
        navigate(`/accounts/${line.accountId}`);
        break;
      case 'SEND_PF_LINK':
        modal.confirm({
          closable: true,
          title: 'Send the proposal form link?',
          content: `BK emails ${line.contact?.name || 'the client'} the link to fill and sign the proposal form on BK's website. You can also copy the link from Policy documents and share it on WhatsApp.`,
          okText: 'Send link',
          onOk: () => run(() => lineService.sendProposalFormLink(line.id), 'Proposal form link sent by BK'),
        });
        break;
      case 'L2_FORM':
        setOpen('l2');
        break;
      case 'CHANGE_INSURER':
        modal.confirm({
          closable: true,
          title: `Change the insurer from ${line.selectedInsurerName || 'the confirmed one'}?`,
          content:
            'The confirmed insurer is released and any payment link closes. The opportunity goes back to Quote Sent to confirm another quote the client was sent - or, with none sent (picked on the website), to Details Captured for fresh rater prices.',
          okText: 'Change insurer',
          onOk: () =>
            run(
              () =>
                lineService.changeInsurer(line.id, { version: line.version }),
              'Insurer released',
            ),
        });
        break;
      case 'FOLLOW_UP_QUOTES':
        setFollowUpAbout('QUOTES');
        setOpen('followUp');
        break;
      case 'FOLLOW_UP_RFQ':
        setFollowUpAbout('RFQ');
        setOpen('followUp');
        break;
      case 'OPEN_RFQ':
        if (line.rfq)
          navigate(`/rfqs/${line.rfq.id}`, { state: { fromLine: line.id } });
        else setOpen('rfq');
        break;
      default:
        break;
    }
  };

  /** Call Now on a call task: the call closes that task. */
  const callOnTask = (taskId: number) => {
    setCallTaskId(taskId);
    setCallMode('CLICK_TO_CALL');
    setOpen('call');
  };

  const quickCall = () =>
    line &&
    run(
      () => lineService.quickCall(line.id),
      `Calling ${line.contact?.name || 'the contact'} - on the activity, no outcome needed`,
    );

  const completeTask = async (taskId: number) => {
    try {
      await taskService.complete(taskId);
      toast.success('Task done');
      announceProgress('small');
      await reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const followUp = async (body: FollowUpPayload) => {
    if (!line) return false;
    const res = await run(
      () => lineService.followUp(line.id, { ...body, version: line.version }),
      'Follow-up recorded',
    );
    return !!res;
  };

  const addTask = async (title: string, dueAt: string) => {
    try {
      await taskService.create({ title, dueAt, lineId: id });
      toast.success('Task added');
      await reload();
      return true;
    } catch (e) {
      toast.error(errorMessage(e));
      return false;
    }
  };

  const doFetchRaterQuotes = async () => {
    if (!line) return;
    setBusy(true);
    setOpen(null);
    try {
      const res: any = await lineService.fetchRaterQuotes(line.id, {
        version: line.version,
      });
      setData(res.line);
      const r = res?.rater;
      if (res?.switchedRoute) {
        // #62: nothing priced
        toast.warning(
          'No insurer could price this risk. The line has moved to Non-DUA. Create the RFQ to continue.',
          8,
        );
      } else {
        toast.success(
          `${r?.priced || 0} insurer${r?.priced === 1 ? '' : 's'} priced`,
        );
      }
      // #61: fresh quotes after the details changed — old against new premium
      const moved = (r?.comparison || []).filter(
        (c: any) => c.from !== null && c.from !== c.to,
      );
      if (moved.length) {
        const money = (v: number | null) =>
          v === null ? 'no price' : `₹${Number(v).toLocaleString('en-IN')}`;
        modal.info({
          closable: true,
          title: 'Fresh quotes from BK',
          content: moved
            .map((c: any) => `${c.insurer}: ${money(c.from)} → ${money(c.to)}`)
            .join('\n'),
          okText: 'OK',
        });
      }
      if (r?.added?.length)
        toast.info(
          `Added to the insurer master from BK: ${r.added.join(', ')}`,
        );
      if (r?.unmatched?.length)
        toast.warning(
          `BK could not price these and BimaSetu does not have them: ${r.unmatched.join(', ')}`,
        );
    } catch (e: any) {
      // a failure stays on screen until read (#59a); it is also in the Activity, and both actions stay
      await reload();
      modal.error({
        closable: true,
        title: 'BK could not give the rater\u2019s prices',
        content: `${errorMessage(e)} - this is noted in the Activity. Try "Get rater prices from BK" again, or record the rater\u2019s prices by hand.`,
        okText: 'OK',
      });
    } finally {
      setBusy(false);
    }
  };

  return {
    line,
    loading,
    error,
    reload,
    open,
    setOpen,
    close: () => setOpen(null),
    callMode,
    callTaskId,
    callOnTask,
    quickCall,
    busy,
    run,
    /** Swaps in a line the server sent back (e.g. with an insurer's refusal on it). */
    setLine: setData,
    doAction,
    completeTask,
    addTask,
    followUp,
    followUpAbout,
    doFetchRaterQuotes,
  };
}
