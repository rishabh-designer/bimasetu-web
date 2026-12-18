import { Alert, App, Form, InputNumber, Skeleton, Switch } from 'antd';
import { useEffect, useState } from 'react';
import Button from '../../../components/Button';
import mastersService from '../../../services/masters';
import { errorMessage } from '../../../utils/format';
import { toast } from '../../../components/Toast';

/**
 * Masters → Vaatun. Send policies to Vaatun: AI Entry reads each policy copy and an approved copy becomes a Draft policy
 * in Vaatun; off, nothing is sent (as BK's send-policy-to-vaatun config). Below it, who the Draft policies are booked by, booked under and credited to (Booked By / Booked Under /
 * Business Credit). People are matched to Vaatun by their partner id (Masters → Users, else found in Vaatun by
 * email); System and Milind Vitvekar are set here.
 */
export default function VaatunCreditingTab() {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [sendPolicies, setSendPolicies] = useState(false);
  const [switching, setSwitching] = useState(false);
  useEffect(() => {
    mastersService
      .vaatunCrediting()
      .then((v) => {
        form.setFieldsValue(v);
        setSendPolicies(v.sendPolicies);
        setLoaded(true);
      })
      .catch((e) => setError(errorMessage(e)));
  }, [form]);

  const toggle = async (on: boolean) => {
    setSwitching(true);
    try {
      const saved = await mastersService.saveVaatunCrediting({ sendPolicies: on });
      setSendPolicies(saved.sendPolicies);
      toast.success(saved.sendPolicies ? 'Policies are sent to Vaatun' : 'Nothing is sent to Vaatun');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSwitching(false);
    }
  };

  const save = async () => {
    const v = await form.validateFields();
    setSaving(true);
    try {
      const saved = await mastersService.saveVaatunCrediting({
        systemPartnerId: v.systemPartnerId ?? null,
        gatewayPartnerId: v.gatewayPartnerId ?? null,
      });
      form.setFieldsValue(saved);
      toast.success('Saved');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  if (error) return <Alert type="error" showIcon message={error} />;
  if (!loaded) return <Skeleton active />;
  return (
    <div className="max-w-3xl">
      <div className="mb-6 flex items-start gap-3 rounded-lg border border-solid border-neutral-200 p-4">
        <Switch checked={sendPolicies} loading={switching} onChange={toggle} aria-label="Send policies to Vaatun" />
        <div>
          <div className="font-medium">Send policies to Vaatun</div>
          <div className="text-sm text-neutral-500">
            {sendPolicies
              ? 'On: AI Entry reads each policy copy, and an approved copy becomes a Draft policy in Vaatun.'
              : 'Off: nothing is sent to Vaatun. Reviewers check only the policy number and dates, and approved copies are not sent.'}
          </div>
        </div>
      </div>
      <table className="mb-4 w-full border-collapse text-sm">
        <thead>
          <tr className="text-left text-xs font-medium text-neutral-500">
            <th className="py-2 pr-3">Policy copy</th>
            <th className="py-2 pr-3">Booked by</th>
            <th className="py-2 pr-3">Booked under</th>
            <th className="py-2">Business credit</th>
          </tr>
        </thead>
        <tbody>
          {[
            ['Desk upload · paid through Ops', 'The desk user who uploaded', 'Opportunity owner', "Owner's manager"],
            ['Desk upload · HDFC Ergo / Future Generali gateway', 'The desk user who uploaded', 'Milind Vitvekar', 'Milind Vitvekar'],
            ["Insurer's API", 'System', 'Opportunity owner', "Owner's manager"],
            ['Record payment · insurer portal', 'System', 'Milind Vitvekar', 'Milind Vitvekar'],
          ].map((r) => (
            <tr key={r[0]} className="border-0 border-t border-solid border-neutral-100">
              {r.map((c, i) => (
                <td key={i} className={`py-2 ${i < 3 ? 'pr-3' : ''} ${i === 0 ? 'font-medium' : ''}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <Alert
        className="mb-4"
        type="info"
        showIcon
        message="People are matched by their Vaatun partner id in Users. When it is empty, BimaSetu finds them in Vaatun by their email and keeps the id."
      />
      <Form form={form} layout="vertical" className="max-w-md">
        <Form.Item name="systemPartnerId" label="Vaatun partner id · System">
          <InputNumber className="w-full" min={1} precision={0} />
        </Form.Item>
        <Form.Item name="gatewayPartnerId" label="Vaatun partner id · Milind Vitvekar (payment gateway and insurer portal)">
          <InputNumber className="w-full" min={1} precision={0} />
        </Form.Item>
        <Button loading={saving} onClick={save}>
          Save
        </Button>
      </Form>
    </div>
  );
}
