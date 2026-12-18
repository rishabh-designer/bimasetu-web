import { CheckCircleFilled, UploadOutlined } from '@ant-design/icons';
import {
  Alert,
  App,
  Checkbox,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Radio,
  Select,
  Spin,
  Steps,
  Switch,
  Typography,
} from 'antd';
import dayjs from 'dayjs';
import { useEffect, useRef, useState } from 'react';
import Button from '../../../components/Button';
import lineService from '../../../services/lines';
import mastersService from '../../../services/masters';
import { LineWorkspace } from '../../../services/types';
import { inr } from '../../../utils/format';
import { toast } from '../../../components/Toast';
import { FieldTextarea } from '../../../components/FieldInput';

const MAX_BYTES = 3.5 * 1024 * 1024;
const TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
// BK's website's lists (component/v3/Forms/SoleProprietorForm, constant DOCUMENT_TYPE, MarineProjectDetails)
const SALUTATIONS = ['Mr', 'Ms', 'Mrs', 'Miss', 'Dr'];
const GENDERS = ['MALE', 'Female', 'Transgender'];
const MARITAL = ['Married', 'Single', 'Divorced', 'Separated'];
const OCCUPATIONS = [
  'Executive - Senior Level', 'Executive - Middle Level', 'Executive Junior Level', 'Software Professional', 'Supervisor',
  'Clerical', 'Salesperson', 'Self employed Professional', 'Businessman/Industrialist Large Scale',
  'Businessman/Industrialist Medium Scale', 'Businessman/Industrialist Small Scale', 'Shop owner', 'Student', 'Not working',
  'Housewife', 'Advocate / Lawyer', 'Chartered Accountants', 'Labourer', 'Others', 'Retired', 'Farming', 'Service',
  'Politically Exposed Person',
];
const ID_DOCS: Record<string, string> = {
  'aadhar-card': 'Aadhaar card',
  'driving-license': 'Driving licence',
  passport: 'Passport',
  'voter-id': 'Voter ID',
};
const PACKING = ['Card Box/Carton', 'Pallets', 'Tankers', 'Standard and Customary', 'Bundles', 'Tins', 'Wooden Crates'];
const ICICI_COVERS: [string, string][] = [
  ['cashlessFacility', 'Cashless facility'],
  ['occupationalDiseaseCover', 'Occupational disease cover'],
  ['subContractorCoverage', 'Sub-contractor coverage'],
  ['compressedAirDiseaseExtensionCover', 'Compressed air disease extension'],
  ['terrorismCover', 'Terrorism cover'],
];
const STEP_TITLES: Record<string, string> = {
  holder: 'Policy holder',
  workers: 'Worker details',
  marine: 'Project details',
  company: 'Company',
  kyc: 'KYC',
  review: 'Review',
};
const opts = (list: string[], labels?: Record<string, string>) => list.map((v) => ({ value: v, label: labels?.[v] || v }));
const day = (v?: string | null) => (v ? dayjs(v) : undefined);
const ymd = (v: any) => (v ? dayjs(v).format('YYYY-MM-DD') : undefined);

const readBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ''));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

/**
 * Buy online through BK (Chola, Magma, Digit, ICICI): the steps BK's website takes the customer through, done by sales
 * for them — policy holder, project (Workmen's Compensation workers or Marine), company, KYC, review — with the same
 * questions and required answers for the insurer and product. Everything is read from and saved to BK; then the
 * insurer's KYC runs and BK makes the payment link.
 */
export default function BkBuyOnlineModal({
  line,
  open,
  busy,
  onClose,
  generate,
  onLineChanged,
}: {
  line: LineWorkspace;
  open: boolean;
  busy: boolean;
  onClose: () => void;
  generate: () => Promise<any>;
  onLineChanged?: () => void;
}) {
  const { message } = App.useApp();
  const inst = line.instant!;
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // BK priced the quote again on the worker step: the new premium, or why BK could not price it
  const [price, setPrice] = useState<{ was?: number | null; now?: number | null; error?: string | null } | null>(null);
  const [current, setCurrent] = useState(0);
  const [reviewed, setReviewed] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [files, setFiles] = useState<Record<string, any>>({});
  const [states, setStates] = useState<{ code: any; name: string }[]>([]);
  const [cities, setCities] = useState<{ code: any; name: string }[]>([]);
  const [pins, setPins] = useState<{ code: any; name: string }[]>([]);
  const [areas, setAreas] = useState<{ areaCode: string; area: string | null }[]>([]);
  const [ports, setPorts] = useState<{ from: string[]; to: string[]; fromCities: string[]; toCities: string[] }>({
    from: [], to: [], fromCities: [], toCities: [],
  });
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});
  const [holderForm] = Form.useForm();
  const [workerForm] = Form.useForm();
  const [marineForm] = Form.useForm();
  const [companyForm] = Form.useForm();
  const [kycForm] = Form.useForm();
  const buyFor = Form.useWatch('another', holderForm);
  const panIndia = Form.useWatch('panIndia', workerForm);
  const stateCode = Form.useWatch('stateCode', workerForm);
  const cityCode = Form.useWatch('cityCode', workerForm);
  const pincode = Form.useWatch('pincode', companyForm);

  const stepKeys: string[] = data?.rules?.steps || ['holder', 'company', 'kyc', 'review'];
  const key = stepKeys[current];
  const rules = data?.rules || {};
  const sole = !!rules.sole;

  const fill = (r: any) => {
    setData(r);
    const st = r.steps || {};
    const k = r.kyc || {};
    const sp = st.soleProprietor || {};
    holderForm.setFieldsValue({
      another: !!st.buyer,
      name: st.holder?.name || '',
      email: st.holder?.email || '',
      companyName: st.holder?.companyName || '',
      buyerName: st.buyer?.name || '',
      buyerEmail: st.buyer?.email || '',
      buyerMobile: st.buyer?.mobile || '',
    });
    const w = st.workers || {};
    workerForm.setFieldsValue({
      workers: w.workers || undefined,
      salary: w.salary || undefined,
      occupationId: w.occupationId || undefined,
      panIndia: r.rules?.specificRiskLocation ? false : w.panIndia !== false,
      address: w.address || '',
      stateCode: w.state?.code || undefined,
      cityCode: w.city?.code || undefined,
      pinCode: w.pincode || undefined,
      covers: w.iciciCovers || {},
    });
    const m = st.marine || {};
    marineForm.setFieldsValue({
      ...m,
      commodityInvoiceDate: day(m.commodityInvoiceDate),
      cargoDocumentDate: day(m.cargoDocumentDate),
      departureDate: day(m.departureDate),
    });
    companyForm.setFieldsValue({
      address: k.address || '',
      placeOfIncorporation: k.placeOfIncorporation || '',
      pincode: k.pincode || '',
      areaCode: k.areaCode || undefined,
      incorporationDate: day(k.incorporationDate),
      salutation: sp.salutation || undefined,
      gender: sp.gender || undefined,
      maritalStatus: sp.maritalStatus || undefined,
      occupation: sp.occupation || undefined,
      dob: day(sp.dob),
      spPan: sp.pan || '',
    });
    kycForm.setFieldsValue({
      gstin: k.gstin || '',
      pan: k.pan || '',
      docType: sp.document?.type || undefined,
      docNumber: sp.document?.number || '',
    });
  };

  useEffect(() => {
    if (!open) return;
    setCurrent(0);
    setPrice(null);
    setReviewed(false);
    setFiles({});
    setError(null);
    setLoading(true);
    lineService
      .instantSteps(line.id)
      .then((r) => {
        fill(r);
        if (r.rules?.productId === 7) mastersService.bkLocations().then(setStates).catch(() => setStates([]));
        if (r.rules?.productId === 17 && r.shipment)
          mastersService
            .marinePorts({ voyage: r.shipment })
            .then((p) => setPorts((x) => ({ ...x, from: p.fromCountries || [], to: p.toCountries || [] })))
            .catch(() => undefined);
      })
      .catch((e: any) => setError(e?.message || 'Could not read the purchase details from BK'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, line.id]);

  useEffect(() => {
    if (stateCode) mastersService.bkLocations({ stateCode }).then(setCities).catch(() => setCities([]));
    else setCities([]);
  }, [stateCode]);
  useEffect(() => {
    if (cityCode) mastersService.bkLocations({ cityCode }).then(setPins).catch(() => setPins([]));
    else setPins([]);
  }, [cityCode]);
  useEffect(() => {
    const p = String(pincode || '');
    if (!/^\d{6}$/.test(p)) return setAreas([]);
    mastersService.areasOfPincode(p).then(setAreas).catch(() => setAreas([]));
  }, [pincode]);

  const portCities = (country: string, side: 'fromCities' | 'toCities') =>
    country &&
    mastersService
      .marinePorts({ country })
      .then((p) => setPorts((x) => ({ ...x, [side]: p.cities || [] })))
      .catch(() => undefined);

  const upload = async (type: string, file?: File) => {
    if (!file) return;
    if (!TYPES.includes(file.type)) return toast.error('Attach a PDF, PNG, JPG or WEBP file');
    if (file.size > MAX_BYTES) return toast.error('Attach a file of up to 3.5 MB');
    setUploading(type);
    try {
      const doc = await lineService.uploadBkKycDocument(line.id, {
        type: type as any,
        fileName: file.name,
        contentType: file.type,
        data: await readBase64(file),
      });
      setFiles((f) => ({ ...f, [type]: doc }));
      if (doc.number) {
        const field = type === 'gst' ? 'gstin' : type === 'pan' ? 'pan' : null;
        if (field && !kycForm.getFieldValue(field)) kycForm.setFieldValue(field, doc.number);
      }
      if (doc.panFromGst && !kycForm.getFieldValue('pan')) kycForm.setFieldValue('pan', doc.panFromGst);
      toast.success(doc.ocrRead ? `Saved in BK · read ${doc.number}` : 'Saved in BK');
    } catch (e: any) {
      toast.error(e?.message || 'Could not save the document in BK');
    } finally {
      setUploading(null);
    }
  };

  // each step saves in BK as the website does, then the next step opens
  const saveStep = async () => {
    setSaving(true);
    setError(null);
    try {
      let r: any;
      if (key === 'holder') {
        const v = await holderForm.validateFields();
        r = await lineService.saveInstantStep(line.id, 'holder', v.another
          ? { buyer: { name: v.buyerName, email: v.buyerEmail, mobile: v.buyerMobile } }
          : { name: v.name, email: v.email, companyName: v.companyName, buyer: null });
      } else if (key === 'workers') {
        const v = await workerForm.validateFields();
        const st = states.find((x) => x.code === v.stateCode);
        const ct = cities.find((x) => x.code === v.cityCode);
        r = await lineService.saveInstantStep(line.id, 'workers', {
          workers: v.workers,
          salary: v.salary,
          occupationId: v.occupationId || null,
          panIndia: !!v.panIndia,
          address: v.address,
          state: v.panIndia ? null : { code: v.stateCode, name: st?.name || null },
          city: v.panIndia ? null : { code: v.cityCode, name: ct?.name || null },
          pincode: v.panIndia ? null : v.pinCode,
          iciciCovers: rules.iciciCovers ? v.covers || {} : undefined,
        });
        if (r.premiumChanged || r.repriceError) {
          // as the website: stay on the step to show the new premium; Save again moves on
          setPrice({ was: r.previousPremium, now: r.repriced, error: r.repriceError });
          onLineChanged?.();
          fill(r);
          if (r.premiumChanged) toast.success(`Premium updated: ${inr(r.repriced)} before GST`);
          return;
        }
        setPrice(null);
      } else if (key === 'marine') {
        const v = await marineForm.validateFields();
        r = await lineService.saveInstantStep(line.id, 'marine', {
          ...v,
          commodityInvoiceDate: ymd(v.commodityInvoiceDate),
          cargoDocumentDate: ymd(v.cargoDocumentDate),
          departureDate: ymd(v.departureDate),
        });
      } else if (key === 'company') {
        const v = await companyForm.validateFields();
        r = await lineService.saveBkKyc(line.id, sole
          ? {
              address: v.address,
              pincode: v.pincode,
              areaCode: v.areaCode,
              soleProprietor: {
                salutation: v.salutation,
                gender: v.gender,
                maritalStatus: v.maritalStatus,
                occupation: v.occupation,
                dob: ymd(v.dob),
                pan: v.spPan?.toUpperCase(),
              },
            }
          : {
              address: v.address,
              placeOfIncorporation: v.placeOfIncorporation,
              pincode: v.pincode,
              areaCode: v.areaCode,
              incorporationDate: ymd(v.incorporationDate),
              // not a sole proprietor without GST: BK's flag off, as the website's save
              soleProprietor: null,
            });
        r = await lineService.instantSteps(line.id);
      } else if (key === 'kyc') {
        const v = await kycForm.validateFields();
        const docs = Object.fromEntries(
          ['pan', 'gst'].filter((k) => files[k]).map((k) => [k, files[k].file]),
        );
        const sp = data?.steps?.soleProprietor?.document || {};
        await lineService.saveBkKyc(line.id, sole
          ? {
              files: docs,
              soleProprietor: {
                document: {
                  type: v.docType,
                  number: v.docNumber,
                  file1: files.id_front?.file || sp.file1 || null,
                  file2: files.id_back?.file || sp.file2 || null,
                },
              },
            }
          : { gstin: v.gstin?.toUpperCase(), pan: v.pan?.toUpperCase(), files: docs, soleProprietor: null });
        r = await lineService.instantSteps(line.id);
      }
      if (r) {
        fill(r);
        setFiles({});
        const left = r.missing?.[key] || [];
        if (left.length) toast.warning(`Saved in BK · still needed: ${left.join(', ')}`);
        else setCurrent((c) => Math.min(c + 1, stepKeys.length - 1));
      }
    } catch (e: any) {
      if (e?.errorFields) return; // the form shows what is missing
      setError(e?.message || 'Could not save in BK');
    } finally {
      setSaving(false);
    }
  };

  const run = async () => {
    const res = await generate();
    if (res) onClose();
  };

  const missing = data?.missing || {};
  const doneOf = (k: string) => (k === 'review' ? false : !(missing[k] || []).length);
  const docBox = (type: string, label: string, inBk: boolean, link?: string | null, required?: boolean) => {
    const f = files[type];
    return (
      <div key={type} className="rounded-lg border border-neutral-200 p-2 text-sm">
        <div className="mb-1 flex items-center justify-between">
          <span>
            {label}
            {required ? ' *' : ''}
          </span>
          {(f || inBk) && <CheckCircleFilled className="text-success-500" />}
        </div>
        <div className="mb-2 text-xs text-neutral-500">
          {f ? `New${f.number ? ` · read ${f.number}` : ''}` : inBk && link ? (
            <a href={link} target="_blank" rel="noopener noreferrer">In BK · view</a>
          ) : inBk ? 'In BK' : 'Not in BK'}
        </div>
        <input
          ref={(el) => {
            inputs.current[type] = el;
          }}
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,.webp"
          className="hidden"
          onChange={(e) => {
            upload(type, e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <Button size="sm" variant="secondary-neutral" loading={uploading === type} onClick={() => inputs.current[type]?.click()}>
          <UploadOutlined /> {inBk || f ? 'Replace' : 'Upload'}
        </Button>
      </div>
    );
  };

  const kyc = data?.kyc || {};
  const spDoc = data?.steps?.soleProprietor?.document || {};
  return (
    <Modal
      open={open}
      width={760}
      title={`Buy online · ${inst.insurerName} through BK`}
      onCancel={onClose}
      destroyOnHidden
      footer={
        <div className="flex items-center justify-between">
          <Button variant="link-neutral" disabled={current === 0} onClick={() => setCurrent((c) => Math.max(0, c - 1))}>
            ← Back
          </Button>
          {key === 'review' ? (
            <Button loading={busy} disabled={!data?.complete || !reviewed} onClick={run}>
              {inst.bkKind === 'GENERALI'
                ? 'Make the payment link'
                : inst.kycLink
                  ? 'Make the payment link again'
                  : 'Run insurer KYC and make the link'}
            </Button>
          ) : (
            <Button loading={saving} disabled={loading || !data} onClick={saveStep}>
              Save in BK and continue
            </Button>
          )}
        </div>
      }
    >
      <Spin spinning={loading}>
        <div className="mb-3 grid grid-cols-3 gap-2 text-sm">
          <div>
            <div className="text-xs text-neutral-500">Insurer</div>
            {inst.insurerName}
          </div>
          <div>
            <div className="text-xs text-neutral-500">Premium (before GST)</div>
            <b>{inr(data?.premium || line.confirmedPremium)}</b>
          </div>
          <div>
            <div className="text-xs text-neutral-500">Customer</div>
            {sole ? 'Sole proprietor · no GST' : 'Business with GST'}
            <div className="text-xs text-neutral-500">
              {rules.soleSource === 'L2' || rules.soleSource === 'L1'
                ? `From the ${rules.soleSource} answers (sole proprietor / GST certificate)`
                : "From the account's customer type"}
            </div>
          </div>
        </div>
        <Steps
          size="small"
          current={current}
          onChange={setCurrent}
          className="mb-4"
          items={stepKeys.map((k) => ({
            title: STEP_TITLES[k],
            status: k === key ? 'process' : doneOf(k) ? 'finish' : 'wait',
          }))}
        />
        {error && <Alert className="mb-3" type="error" showIcon message={error} />}
        {inst.kycLink && (
          <Alert
            className="mb-3"
            type="warning"
            showIcon
            message={`${inst.insurerName} needs the client to complete KYC on HDFC's page`}
            description={
              <>
                HDFC could not verify the KYC BK holds. Share this link with the client; when they have completed it,
                make the payment link again.
                <Typography.Paragraph className="!mb-0 !mt-2" copyable={{ text: inst.kycLink }}>
                  <a href={inst.kycLink} target="_blank" rel="noopener noreferrer">
                    HDFC KYC link
                  </a>
                </Typography.Paragraph>
              </>
            }
          />
        )}
        {inst.bkKind === 'GENERALI' && key === 'review' && (
          <Alert
            className="mb-3"
            type="info"
            showIcon
            message="No insurer KYC for Generali"
            description="BK starts Generali's payment and BimaSetu makes a payment link that opens Generali's payment page. After paying, the client comes back to BK's website."
          />
        )}
        {inst.lastError && !inst.kycLink && key === 'review' && (
          <Alert className="mb-3" type="error" showIcon message={`${inst.insurerName} refused last time`} description={inst.lastError} />
        )}
        {data && key !== 'review' && (missing[key] || []).length > 0 && (
          <Alert className="mb-3" type="warning" showIcon message={`Still needed: ${missing[key].join(', ')}`} />
        )}

        {key === 'holder' && (
          <Form form={holderForm} layout="vertical">
            <Form.Item name="another" valuePropName="checked">
              <Checkbox>Buy in another person's name</Checkbox>
            </Form.Item>
            {buyFor ? (
              <div className="grid grid-cols-2 gap-x-3">
                <Form.Item name="buyerName" label="Buyer's full name" rules={[{ required: true, min: 3, message: '3 letters or more' }]}>
                  <Input />
                </Form.Item>
                <Form.Item name="buyerMobile" label="Buyer's mobile" rules={[{ required: true, pattern: /^\d{10}$/, message: '10 digits' }]}>
                  <Input inputMode="numeric" maxLength={10} />
                </Form.Item>
                <Form.Item name="buyerEmail" label="Buyer's email" className="col-span-2" rules={[{ required: true, type: 'email' }]}>
                  <Input />
                </Form.Item>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-3">
                <Form.Item name="name" label="Full name as per PAN" rules={[{ required: true, min: 3, message: '3 letters or more' }]}>
                  <Input />
                </Form.Item>
                <Form.Item name="email" label="Email address" rules={[{ required: true, type: 'email' }]}>
                  <Input />
                </Form.Item>
                <Form.Item name="companyName" label="Business name" className="col-span-2" rules={[{ required: true }]}>
                  <Input />
                </Form.Item>
              </div>
            )}
          </Form>
        )}

        {key === 'workers' && (
          <Form form={workerForm} layout="vertical">
            {price?.error ? (
              <Alert
                className="mb-3"
                type="error"
                showIcon
                message={`BK could not price ${inst.insurerName} for these worker details`}
                description={`${price.error}. The details are saved in BK; change them or save again to price again.`}
              />
            ) : price?.now ? (
              <Alert
                className="mb-3"
                type="success"
                showIcon
                message={`Premium updated: ${inr(price.was)} → ${inr(price.now)} (before GST)`}
                description="BK priced the quote again for the new worker details. Save in BK and continue to go on."
              />
            ) : null}
            {data?.steps?.workers?.occupancy && (
              <div className="mb-3 text-sm text-neutral-600">Occupancy (L1): {data.steps.workers.occupancy}</div>
            )}
            <div className="grid grid-cols-2 gap-x-3">
              <Form.Item name="workers" label="Number of workers" rules={[{ required: true, type: 'number', min: 1 }]}>
                <InputNumber className="w-full" min={1} precision={0} />
              </Form.Item>
              <Form.Item
                name="salary"
                label="Monthly salary of workers"
                rules={[{ required: true, type: 'number', min: 5000, message: "Can't be less than 5,000" }]}
              >
                <InputNumber className="w-full" min={0} precision={0} />
              </Form.Item>
              {rules.occupation && (
                <Form.Item name="occupationId" label={rules.occupationLabel} className="col-span-2" rules={[{ required: true }]}>
                  <Select
                    showSearch
                    optionFilterProp="label"
                    placeholder={`Search ${String(rules.occupationLabel).toLowerCase()}`}
                    options={(data?.occupations || []).map((o: any) => ({ value: o.id, label: o.label }))}
                  />
                </Form.Item>
              )}
            </div>
            <Form.Item name="panIndia" label="Risk location to be covered" valuePropName="checked">
              <Switch checkedChildren="Pan India" unCheckedChildren="Specific" disabled={rules.specificRiskLocation} />
            </Form.Item>
            {rules.specificRiskLocation && (
              <div className="-mt-3 mb-3 text-xs text-neutral-500">{inst.insurerName} needs a specific risk location.</div>
            )}
            {!panIndia && (
              <div className="grid grid-cols-2 gap-x-3">
                <Form.Item name="address" label="Risk address" className="col-span-2" rules={[{ required: true }]}>
                  <Input />
                </Form.Item>
                <Form.Item name="stateCode" label="Risk state" rules={[{ required: true }]}>
                  <Select showSearch optionFilterProp="label" options={states.map((x) => ({ value: x.code, label: x.name }))}
                    onChange={() => workerForm.setFieldsValue({ cityCode: undefined, pinCode: undefined })} />
                </Form.Item>
                <Form.Item name="cityCode" label="Risk city" rules={[{ required: true }]}>
                  <Select showSearch optionFilterProp="label" options={cities.map((x) => ({ value: x.code, label: x.name }))}
                    onChange={() => workerForm.setFieldsValue({ pinCode: undefined })} />
                </Form.Item>
                <Form.Item name="pinCode" label="Pincode" rules={[{ required: true }]}>
                  <Select showSearch options={pins.map((x) => ({ value: String(x.code), label: x.name }))} />
                </Form.Item>
              </div>
            )}
            {rules.iciciCovers && (
              <>
                <div className="mb-2 text-sm font-medium">Additional covers</div>
                {ICICI_COVERS.map(([k, label]) => (
                  <Form.Item key={k} name={['covers', k]} valuePropName="checked" className="mb-1">
                    <Checkbox>{label}</Checkbox>
                  </Form.Item>
                ))}
              </>
            )}
          </Form>
        )}

        {key === 'marine' && (
          <Form form={marineForm} layout="vertical">
            <div className="grid grid-cols-2 gap-x-3">
              {data?.shipment && (
                <>
                  <Form.Item name="toPortCountryName" label="To port country" rules={[{ required: true }]}>
                    <Select showSearch options={opts(ports.to)} onChange={(c) => portCities(c, 'toCities')} />
                  </Form.Item>
                  <Form.Item name="toPortCityName" label="To port city" rules={[{ required: true }]}>
                    <Select showSearch options={opts(ports.toCities)} />
                  </Form.Item>
                  <Form.Item name="fromPortCountryName" label="From port country" rules={[{ required: true }]}>
                    <Select showSearch options={opts(ports.from)} onChange={(c) => portCities(c, 'fromCities')} />
                  </Form.Item>
                  <Form.Item name="fromPortCityName" label="From port city" rules={[{ required: true }]}>
                    <Select showSearch options={opts(ports.fromCities)} />
                  </Form.Item>
                </>
              )}
              <Form.Item name="commodityInvoiceNumber" label="Commodity invoice number" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item name="commodityInvoiceDate" label="Commodity invoice date" rules={[{ required: true }]}>
                <DatePicker className="w-full" format="DD MMM YYYY" />
              </Form.Item>
              <Form.Item name="commodityPacking" label="Commodity packing" rules={[{ required: true }]}>
                <Select options={opts(PACKING)} />
              </Form.Item>
              <Form.Item name="cargoDocumentNumber" label="Cargo document number" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item name="cargoDocumentDate" label="Cargo document date" rules={[{ required: true }]}>
                <DatePicker className="w-full" format="DD MMM YYYY" disabledDate={(d) => d.isAfter(dayjs())} />
              </Form.Item>
              <Form.Item name="voyageFrom" label="Voyage from" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item name="voyageTo" label="Voyage to" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item name="departureDate" label="Departure date" rules={[{ required: true }]}>
                <DatePicker className="w-full" format="DD MMM YYYY" />
              </Form.Item>
              <Form.Item name="basicCoverageDeductible" label="Basic coverage deductible" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </div>
          </Form>
        )}

        {key === 'company' && (
          <Form form={companyForm} layout="vertical">
            {sole ? (
              <div className="grid grid-cols-2 gap-x-3">
                <Form.Item name="salutation" label="Salutation" rules={[{ required: true }]}>
                  <Select options={opts(SALUTATIONS)} />
                </Form.Item>
                <Form.Item name="gender" label="Gender" rules={[{ required: true }]}>
                  <Select options={opts(GENDERS, { MALE: 'Male' })} />
                </Form.Item>
                <Form.Item name="maritalStatus" label="Marital status" rules={[{ required: true }]}>
                  <Select options={opts(MARITAL)} />
                </Form.Item>
                <Form.Item name="occupation" label="Occupation" rules={[{ required: true }]}>
                  <Select showSearch options={opts(OCCUPATIONS)} />
                </Form.Item>
                <Form.Item
                  name="dob"
                  label="Date of birth"
                  rules={[
                    { required: true },
                    {
                      validator: (_, v) => {
                        const age = v ? dayjs().diff(v, 'year') : 0;
                        return !v || (age >= 18 && age <= 100) ? Promise.resolve() : Promise.reject(new Error('Age must be 18 to 100'));
                      },
                    },
                  ]}
                >
                  <DatePicker className="w-full" format="DD MMM YYYY" />
                </Form.Item>
                <Form.Item name="spPan" label="PAN card number" rules={[{ required: true, pattern: /^[A-Za-z]{5}[0-9]{4}[A-Za-z]$/, message: 'Not a valid PAN' }]}>
                  <Input className="font-mono uppercase" maxLength={10} />
                </Form.Item>
                {rules.soleAddress && (
                  <>
                    <Form.Item name="address" label="Address" className="col-span-2" rules={[{ required: true }]}>
                      <FieldTextarea minRows={2} />
                    </Form.Item>
                    <Form.Item name="pincode" label="Pincode" rules={[{ required: true, pattern: /^[1-9][0-9]{5}$/, message: 'Six digits' }]}>
                      <Input inputMode="numeric" maxLength={6} />
                    </Form.Item>
                  </>
                )}
                {rules.areaCode && (
                  <Form.Item name="areaCode" label="Area code" rules={[{ required: true }]}>
                    <Select options={areas.map((a) => ({ value: a.areaCode, label: `${a.area || a.areaCode} · ${a.areaCode}` }))} />
                  </Form.Item>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-3">
                <Form.Item name="address" label="Address" className="col-span-2" rules={[{ required: true }]}>
                  <FieldTextarea minRows={2} maxLength={300} />
                </Form.Item>
                <Form.Item name="placeOfIncorporation" label="Place of incorporation" rules={[{ required: true }]}>
                  <Input maxLength={120} />
                </Form.Item>
                <Form.Item name="incorporationDate" label="Incorporation date" rules={[{ required: true }]}>
                  <DatePicker className="w-full" format="DD MMM YYYY" disabledDate={(d) => d.isAfter(dayjs())} />
                </Form.Item>
                <Form.Item name="pincode" label="Pincode" rules={[{ required: true, pattern: /^[1-9][0-9]{5}$/, message: 'Six digits' }]}>
                  <Input inputMode="numeric" maxLength={6} />
                </Form.Item>
                <Form.Item name="areaCode" label="Area code" rules={[{ required: !!rules.areaCode }]}>
                  <Select
                    allowClear
                    placeholder={areas.length ? 'Choose the area' : 'Enter the pincode first'}
                    options={areas.map((a) => ({ value: a.areaCode, label: `${a.area || a.areaCode} · ${a.areaCode}` }))}
                  />
                </Form.Item>
              </div>
            )}
          </Form>
        )}

        {key === 'kyc' && (
          <Form form={kycForm} layout="vertical">
            {sole ? (
              <>
                <div className="grid grid-cols-2 gap-x-3">
                  <Form.Item name="docType" label="ID document" rules={[{ required: true }]}>
                    <Radio.Group options={opts(Object.keys(ID_DOCS), ID_DOCS)} />
                  </Form.Item>
                  <Form.Item name="docNumber" label="Document number" rules={[{ required: true }]}>
                    <Input className="uppercase" />
                  </Form.Item>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {docBox('id_front', 'Front', !!spDoc.file1, null, true)}
                  {docBox('id_back', 'Back', !!spDoc.file2, null, true)}
                  {rules.panCard && docBox('pan', 'PAN card', !!kyc.documents?.pan, kyc.links?.pan, true)}
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-x-3">
                  <Form.Item name="gstin" label="GSTIN" rules={[{ required: true, pattern: /^[0-9]{2}[A-Za-z]{5}[0-9]{4}[A-Za-z][1-9A-Za-z][Zz][0-9A-Za-z]$/, message: 'Not a valid GSTIN' }]}>
                    <Input className="font-mono uppercase" maxLength={15} />
                  </Form.Item>
                  <Form.Item name="pan" label="PAN" rules={[{ required: true, pattern: /^[A-Za-z]{5}[0-9]{4}[A-Za-z]$/, message: 'Not a valid PAN' }]}>
                    <Input className="font-mono uppercase" maxLength={10} />
                  </Form.Item>
                </div>
                {/* as the website: a business with GST gives its GST certificate and PAN card (no Aadhaar) */}
                <div className="grid grid-cols-2 gap-2">
                  {docBox('gst', 'GST certificate', !!kyc.documents?.gst, kyc.links?.gst, true)}
                  {docBox('pan', 'PAN card', !!kyc.documents?.pan, kyc.links?.pan, !!rules.panCard)}
                </div>
              </>
            )}
          </Form>
        )}

        {key === 'review' && data && (
          <>
            {stepKeys
              .filter((k) => k !== 'review')
              .map((k) => (
                <div key={k} className="mb-2 flex items-center justify-between rounded-lg border border-neutral-200 p-2 text-sm">
                  <span>
                    {doneOf(k) ? <CheckCircleFilled className="mr-2 text-success-500" /> : null}
                    {STEP_TITLES[k]}
                    {!doneOf(k) && <span className="ml-2 text-warning-700">needs {missing[k].join(', ')}</span>}
                  </span>
                  <Button size="sm" variant="link-neutral" onClick={() => setCurrent(stepKeys.indexOf(k))}>
                    {doneOf(k) ? 'Review' : 'Complete'}
                  </Button>
                </div>
              ))}
            <Checkbox className="mt-2" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)}>
              I've checked these details with the client
            </Checkbox>
            <Alert
              className="mt-3"
              type="info"
              showIcon
              message={
                'The insurer runs its KYC on what BK holds, then BK makes the payment link. Nothing is sent to the client yet.' +
                (line.stage === 9 ? ' A passed KYC also verifies this account.' : '')
              }
            />
          </>
        )}
      </Spin>
    </Modal>
  );
}
