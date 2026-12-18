import { App, Form } from 'antd';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, useMasters } from '../../context/AuthContext';
import accountService, { GstinLookup } from '../../services/accounts';
import opportunityService from '../../services/opportunities';
import { Contact, OPENS_AT_LABEL } from '../../services/types';
import { errorMessage } from '../../utils/format';
import { ApiError } from '../../utils/getRestClient';
import { toast } from '../../components/Toast';

/** When New opportunity is opened from Account 360, the account is fixed. */
export interface OnAccount {
  id: number;
  legalName: string;
  isProvisional: boolean;
  contacts: Contact[];
}

/**
 * New opportunity (prototype v75): one opportunity is one product.
 *  - From scratch: GSTIN first; a match fills and locks the name; no GSTIN → provisional account.
 *    A new account needs its communication address (GST address optional); the POC needs name, mobile and email.
 *  - On an account: pick one of its active contacts, then product, business type and source.
 */
export function useNewOpportunity(
  onCreated?: () => void,
  onAccount?: OnAccount,
) {
  const { user } = useAuth();
  const masters = useMasters();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [visible, setVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // the open opportunity for the same product, when creating a second one was refused (QA 22)
  const [existing, setExisting] = useState<ApiError['existing'] | null>(null);
  const [lookupRes, setLookupRes] = useState<GstinLookup | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const gstin = Form.useWatch('gstin', form);
  const isSole = Form.useWatch('isSoleProprietor', form);
  const hasGst = Form.useWatch('hasGst', form);
  const aadhaar = Form.useWatch('aadhaar', form);
  const dropStep = Form.useWatch('webDropStep', form);
  // v75.32: not a sole proprietor, or one with GST → GSTIN; a sole proprietor without GST → Aadhaar
  const customerType =
    isSole === false
      ? 'CO'
      : isSole === true && hasGst !== undefined
        ? hasGst
          ? 'SOLE_GST'
          : 'SOLE_NOGST'
        : null;
  const byAadhaar = customerType === 'SOLE_NOGST';

  const open = () => {
    form.resetFields();
    const active = onAccount?.contacts.filter((c) => c.active !== false) || [];
    if (active.length) form.setFieldValue('contactId', active[0].id);
    setLookupRes(null);
    setLookupError(null);
    setError(null);
    setExisting(null);
    setVisible(true);
  };

  const lookupByAadhaar = async () => {
    const a = String(form.getFieldValue('aadhaar') || '').replace(/[\s-]/g, '');
    setLookupRes(null);
    setLookupError(null);
    if (!a) return;
    try {
      const res = await accountService.lookupAadhaar(a);
      setLookupRes({ gstin: '', pan: '', state: null, match: res.match });
      if (res.match) form.setFieldValue('legalName', res.match.legalName);
    } catch (e) {
      setLookupError(errorMessage(e));
    }
  };

  const lookup = async () => {
    if (byAadhaar) return lookupByAadhaar();
    const g = String(form.getFieldValue('gstin') || '')
      .trim()
      .toUpperCase();
    setLookupRes(null);
    setLookupError(null);
    if (!g) return;
    form.setFieldValue('gstin', g);
    try {
      const res = await accountService.lookup(g);
      setLookupRes(res);
      if (res.match) form.setFieldValue('legalName', res.match.legalName);
    } catch (e) {
      setLookupError(errorMessage(e));
    }
  };

  const submit = async (values: any) => {
    if (lookupError) return;
    setSaving(true);
    setError(null);
    setExisting(null);
    try {
      const res = await opportunityService.create(
        onAccount
          ? {
              accountId: onAccount.id,
              contactId: values.contactId,
              productId: values.productId,
              businessType: values.businessType,
              source: values.source,
              webDropStep: values.webDropStep,
              leadSi: values.leadSi,
              leadTurnover: values.leadTurnover,
              webQuote: values.webQuote,
            }
          : {
              ...values,
              gstin: byAadhaar
                ? undefined
                : values.gstin?.trim().toUpperCase() || undefined,
              aadhaar: byAadhaar
                ? values.aadhaar?.replace(/[\s-]/g, '') || undefined
                : undefined,
              gstAddress: byAadhaar ? undefined : values.gstAddress,
            },
      );
      res.warnings.forEach((w) => toast.warning(w));
      toast.success(
        res.assignment && res.assignment.userId
          ? res.assignment.fallback
            ? `Website lead created - Lead assignment found nobody, so the Sales fallback user ${res.assignment.who} has it`
            : `Website lead created - routed to ${res.assignment.who} (Logic ${res.assignment.logic} · ${res.assignment.outcomeLabel})`
          : 'Opportunity created - it is yours',
      );
      setVisible(false);
      onCreated?.();
      navigate(`/opportunities/${res.lineId}`);
    } catch (e) {
      setError(errorMessage(e));
      setExisting((e as ApiError)?.existing || null);
    } finally {
      setSaving(false);
    }
  };

  const productOptions = useMemo(
    () =>
      Object.entries(
        masters.products.reduce<
          Record<string, { label: string; value: number }[]>
        >((acc, p) => {
          (acc[p.category] = acc[p.category] || []).push({
            label: p.name,
            value: p.id,
          });
          return acc;
        }, {}),
      ).map(([label, options]) => ({ label, options })),
    [masters],
  );

  const match = lookupRes?.match || null;
  return {
    canCreate: !!user && user.role !== 'CS',
    form,
    visible,
    open,
    close: () => setVisible(false),
    submit,
    saving,
    error,
    existing,
    openExisting: () => {
      if (!existing) return;
      setVisible(false);
      navigate(`/opportunities/${existing.lineId}`);
    },
    lookup,
    lookupError,
    match,
    lookupHint:
      lookupRes && !match
        ? `New company · PAN ${lookupRes.pan}${lookupRes.state ? ` · ${lookupRes.state}` : ''}`
        : undefined,
    noGstin: byAadhaar ? true : !gstin,
    customerType,
    byAadhaar,
    hasAadhaar: !!aadhaar,
    /** Where the chosen website drop-off opens; a KYC landing needs the quote the customer picked. */
    dropOpensAt:
      masters.funnelSteps.find((f) => f.step === dropStep)?.opensAt || null,
    insurerOptions: masters.insurers.map((i) => ({
      label: i.name,
      value: i.id,
    })),
    /** A new account needs its addresses; a matched one already has them. */
    needsAddress: !match,
    productOptions,
    sourceOptions: masters.sources.map((s) => ({ label: s, value: s })),
    funnelOptions: masters.funnelSteps.map((f) => ({
      label: `${f.step} · ${f.priority} · opens at ${OPENS_AT_LABEL[f.opensAt] || 'New Lead'}`,
      value: f.step,
    })),
    contactOptions: (onAccount?.contacts || [])
      .filter((c) => c.active !== false)
      .map((c) => ({
        label: `${c.name}${c.designation ? ` · ${c.designation}` : ''}`,
        value: c.id,
      })),
  };
}
