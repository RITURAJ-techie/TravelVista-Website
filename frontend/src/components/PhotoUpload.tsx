import { useRef, useState } from 'react';
import { errorMessage, uploadFile } from '../lib/api';
import { Icon } from './Icon';

/** Admin button: pick a JPG/PNG/WebP (max 5 MB) and upload it as the photo of a destination or tour. */
export function PhotoUpload({ path, label = 'Upload photo', onUploaded }: { path: string; label?: string; onUploaded: (msg: string, ok: boolean) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const pick = async (file?: File) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return onUploaded('That photo is larger than 5 MB.', false);
    setBusy(true);
    try {
      await uploadFile(path, 'photo', file);
      onUploaded('Photo uploaded.', true);
    } catch (e) {
      onUploaded(errorMessage(e), false);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  return (
    <>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label={label} onChange={(e) => pick(e.target.files?.[0])} />
      <button type="button" className="btn-outline btn-sm" disabled={busy} onClick={() => input.current?.click()}>
        <Icon name="camera" className="h-3.5 w-3.5" /> {busy ? 'Uploading…' : label}
      </button>
    </>
  );
}
