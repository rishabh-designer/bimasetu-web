import { App, Upload } from 'antd';
import type { RcFile } from 'antd/es/upload';
import { InboxOutlined, PaperClipOutlined } from '@ant-design/icons';
import { useState } from 'react';
import lineService from '../services/lines';
import { DeskQueryFile } from '../services/types';
import { errorMessage } from '../utils/format';
import { downloadAuthenticatedFile, openAuthenticatedFile } from '../utils/getRestClient';
import Button from './Button';
import { toast } from './Toast';

/** A file attached to a query: the desk's question or the owner's reply. */
export interface QueryFile {
  id: number;
  name: string;
  size: number | null;
}

const ACCEPT = '.pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx,.csv';

/** Files to send with a query or its reply: PDF, Word, Excel, CSV, JPG or PNG; up to 5, 10 MB each. */
export function QueryFilesPicker({
  files,
  onChange,
}: {
  files: RcFile[];
  onChange: (update: (prev: RcFile[]) => RcFile[]) => void;
}) {
  return (
    <Upload
      accept={ACCEPT}
      multiple
      beforeUpload={(f) => {
        // called once per file of a multi-select: add to the latest list, not the one this render saw
        onChange((prev) => [...prev, f].slice(0, 5));
        return false;
      }}
      onRemove={(u) => onChange((prev) => prev.filter((f) => f.uid !== u.uid))}
      fileList={files.map((f) => ({ uid: f.uid, name: f.name, status: 'done' as const }))}
    >
      <Button size="sm" variant="secondary-neutral" disabled={files.length >= 5}>
        Attach files (PDF, Word, Excel, images; up to 5)
      </Button>
    </Upload>
  );
}

/** PDFs and images open in a new tab; Word, Excel and CSV files download under their own name. */
export function openQueryFile(url: string, f: QueryFile) {
  return /\.(pdf|png|jpe?g)$/i.test(f.name) ? openAuthenticatedFile(url) : downloadAuthenticatedFile(url, f.name);
}

/** Files attached to a query, each opening (or downloading) on a click. */
export function QueryFileLinks({ files, onOpen, label }: { files: QueryFile[]; onOpen: (f: QueryFile) => void; label?: string }) {
  if (!files.length) return null;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-3 text-xs">
      {label && <span className="text-neutral-500">{label}</span>}
      {files.map((f) => (
        <a key={f.id} className="text-primary-400" onClick={() => onOpen(f)}>
          {f.name}
        </a>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- the desks' files (Post-payment Ops, Payment Ops)
// Sent as base64 in the request and kept with the company's documents in BK (or BimaSetu's own store); opened through
// lines.queryFile. Placement's files, above, are uploads kept in BimaSetu and opened by id.
const TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
const MAX_FILES = 5;
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_TOTAL = 15 * 1024 * 1024;

const readBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ''));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

/** The files as the API takes them: [{fileName, contentType, data (base64)}]. */
export const filesPayload = (files: File[]) =>
  Promise.all(files.map(async (f) => ({ fileName: f.name, contentType: f.type, data: await readBase64(f) })));

/**
 * Attach documents to a query (the question or the answer): up to 5 PDFs or images, 10 MB each, 15 MB in all.
 * The parent keeps the File list.
 */
export function AttachFiles({ files, onChange }: { files: File[]; onChange: (files: File[]) => void }) {
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mt-3">
      <Upload.Dragger
        accept=".pdf,.png,.jpg,.jpeg,.webp"
        multiple
        showUploadList={false}
        beforeUpload={(f, batch) => {
          // antd calls this once per file of a batch: take the batch on its first file only
          if (f !== batch[0]) return false;
          const next = [...files];
          for (const b of batch) {
            if (!TYPES.includes(b.type)) {
              setError(`${b.name}: a PDF, PNG, JPG or WEBP`);
              return false;
            }
            if (b.size > MAX_BYTES) {
              setError(`${b.name}: up to 10 MB`);
              return false;
            }
            next.push(b);
          }
          if (next.length > MAX_FILES) {
            setError(`Up to ${MAX_FILES} files`);
            return false;
          }
          if (next.reduce((n, x) => n + x.size, 0) > MAX_TOTAL) {
            setError('Up to 15 MB in all');
            return false;
          }
          setError(null);
          onChange(next);
          return false;
        }}
      >
        <p className="ant-upload-drag-icon m-0">
          <InboxOutlined />
        </p>
        <p className="m-0 text-sm">Attach documents (optional)</p>
        <p className="m-0 text-xs text-neutral-500">PDF or image · up to 5 files, 10 MB each</p>
      </Upload.Dragger>
      {error && <div className="mt-1 text-xs text-error-600">{error}</div>}
      {files.length > 0 && (
        <ul className="m-0 mt-2 list-none p-0">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="flex items-center justify-between gap-2 py-0.5 text-sm">
              <span className="truncate">
                <PaperClipOutlined className="mr-1 text-neutral-500" />
                {f.name}
              </span>
              <button
                type="button"
                className="cursor-pointer border-0 bg-transparent p-0 text-xs text-error-600"
                onClick={() => onChange(files.filter((_, j) => j !== i))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * The files on a query, each opened on click: a short-lived link from BK, or the bytes from BimaSetu's own store.
 * query: the query's id (a number, or PAY-… for Payment Ops).
 */
export function QueryFileList({
  lineId,
  query,
  side,
  files,
}: {
  lineId: number;
  query: number | string;
  side: 'question' | 'reply';
  files?: DeskQueryFile[] | null;
}) {
  const { message } = App.useApp();
  if (!files?.length) return null;
  const open = async (index: number) => {
    // opened first, in the click, so the browser does not block it as a pop-up
    const w = window.open('', '_blank');
    try {
      const got = await lineService.queryFile(lineId, { query: String(query), side, index });
      let url = got.link;
      if (!url && got.data) {
        const bytes = Uint8Array.from(atob(got.data), (c) => c.charCodeAt(0));
        url = URL.createObjectURL(new Blob([bytes], { type: got.contentType }));
      }
      if (!url) throw new Error('The file is not available');
      if (w) w.location.href = url;
      else window.location.href = url;
    } catch (e) {
      w?.close();
      toast.error(errorMessage(e));
    }
  };
  return (
    <div className="mt-1.5 flex flex-wrap gap-2">
      {files.map((f, i) => (
        <button
          key={`${f.fileName}-${i}`}
          type="button"
          onClick={() => open(i)}
          className="inline-flex max-w-[240px] cursor-pointer items-center gap-1 rounded-md border border-solid border-neutral-200 bg-neutral-0 px-2 py-0.5 text-xs text-primary-500 hover:border-primary-200"
          title={f.fileName}
        >
          <PaperClipOutlined />
          <span className="truncate">{f.fileName}</span>
        </button>
      ))}
    </div>
  );
}
