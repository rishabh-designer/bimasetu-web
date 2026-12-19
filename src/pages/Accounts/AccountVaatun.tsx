import {Button, Table} from 'antd';
import { useEffect, useState } from 'react';
import EmptyState from '../../components/EmptyState';
import accountService from '../../services/accounts';
import { VaatunAccount } from '../../services/types';
import { fmtDate } from '../../utils/format';
import { toast } from '../../components/Toast';

/**
 * The account's record in Vaatun (accounts brought over from it), read live: the files Vaatun holds (KYC and others)
 * and Vaatun's contacts. Its policies are on the Policies tab, next to BK's. BimaSetu keeps none of it; a file opens
 * through a fresh short-lived link.
 */
export default function AccountVaatun({
  accountId,
  onCount,
}: {
  accountId: number;
  onCount?: (n: number) => void;
}) {
  const [data, setData] = useState<VaatunAccount | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    accountService
      .vaatun(accountId)
      .then((r) => {
        if (!live) return;
        setData(r);
        onCount?.(r.files?.length || 0);
      })
      .catch(
        (e: any) =>
          live &&
          setFailed(
            e?.message || 'Could not read the account from Vaatun just now.',
          ),
      );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId]);

  const open = async (
    key: string,
    fetchLink: () => Promise<{ url: string | null }>,
    missing: string,
  ) => {
    setOpening(key);
    try {
      const r = await fetchLink();
      if (r?.url) window.open(r.url, '_blank', 'noopener');
      else toast.warning(missing);
    } catch (e: any) {
      toast.error(e?.message || 'Could not open it from Vaatun');
    } finally {
      setOpening(null);
    }
  };

  if (failed) return <div className="text-sm text-neutral-500">{failed}</div>;
  if (data && !data.linked)
    return (
      <EmptyState
        title="Not from Vaatun"
        body="This account was not brought over from Vaatun."
      />
    );
  if (data && !data.found)
    return (
      <EmptyState
        title="Not found in Vaatun"
        body={`Vaatun has no account ${data.vaatunAccountId} (or BimaSetu's key cannot see it).`}
      />
    );

  return (
    <div className="flex flex-col gap-6">
      <div className="text-xs text-neutral-500">
        Read live from Vaatun account {data?.vaatunAccountId ?? '…'}
        {data?.name ? ` · ${data.name}` : ''}. Its policies are on the Policies
        tab. Nothing here is kept in BimaSetu.
      </div>

      <section>
        <div className="mb-2 font-medium">Files (KYC and others)</div>
        <Table
          className="line-table-wrap"
          size="small"
          rowKey="id"
          loading={!data}
          pagination={false}
          dataSource={data?.files || []}
          locale={{ emptyText: 'Vaatun has no file on this account' }}
          columns={[
            {
              title: 'File',
              render: (_: any, f) =>
                f.title ||
                `${f.fileType || 'File'}${f.fileExt ? ` (.${f.fileExt})` : ''}`,
            },
            { title: 'Type', render: (_: any, f) => f.fileType || '-' },
            {
              title: 'Added',
              render: (_: any, f) => (f.createdAt ? fmtDate(f.createdAt) : '-'),
            },
            {
              title: '',
              render: (_: any, f) => (
                <Button
                  size="small"
                  loading={opening === `f-${f.id}`}
                  onClick={() =>
                    open(
                      `f-${f.id}`,
                      () => accountService.vaatunFile(accountId, f.id),
                      'Vaatun gave no link for this file',
                    )
                  }
                >
                  Open
                </Button>
              ),
            },
          ]}
        />
      </section>

      <section>
        <div className="mb-2 font-medium">Contacts in Vaatun</div>
        <Table
          className="line-table-wrap"
          size="small"
          rowKey={(c, i) => `${c.name}-${c.phone}-${c.email}-${i}`}
          loading={!data}
          pagination={false}
          dataSource={data?.contacts || []}
          locale={{ emptyText: 'Vaatun has no contact on this account' }}
          columns={[
            { title: 'Name', render: (_: any, c) => c.name || '-' },
            {
              title: 'Designation',
              render: (_: any, c) => c.designation || '-',
            },
            { title: 'Mobile', render: (_: any, c) => c.phone || '-' },
            { title: 'Email', render: (_: any, c) => c.email || '-' },
          ]}
        />
      </section>
    </div>
  );
}
