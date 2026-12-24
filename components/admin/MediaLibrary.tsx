'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ACCEPTED_IMAGE_TYPES, uploadImage } from '@/lib/admin-upload';

export interface MediaItem {
  id: string;
  url: string;
  filename: string | null;
  alt: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  created_at: string;
}

export interface PickedImage {
  url: string;
  alt: string;
}

const FONT = { fontFamily: 'Effra, Arial, sans-serif' };

function formatBytes(n: number | null) {
  if (!n) return '';
  return n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`;
}

/**
 * Image library. `mode="pick"` renders as a modal and returns the chosen image with ALT text;
 * `mode="manage"` renders inline for browsing, uploading and editing ALT text.
 */
export default function MediaLibrary({
  mode,
  onPick,
  onClose,
  initialAlt,
}: {
  mode: 'pick' | 'manage';
  onPick?: (image: PickedImage) => void;
  onClose?: () => void;
  initialAlt?: string;
}) {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notConfigured, setNotConfigured] = useState(false);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [altDraft, setAltDraft] = useState('');
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [savingAlt, setSavingAlt] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async (q: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/media?q=${encodeURIComponent(q)}`);
      const json = await res.json().catch(() => ({}));
      if (res.status === 503 && json.notConfigured) {
        setNotConfigured(true);
        setItems([]);
      } else if (!res.ok) {
        throw new Error(json.error || 'Could not load media');
      } else {
        setItems(json.media || []);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load media');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => load(query), query ? 250 : 0);
    return () => clearTimeout(t);
  }, [query, load]);

  const select = (item: MediaItem) => {
    setSelected(item);
    setAltDraft(item.alt || (mode === 'pick' ? initialAlt || '' : ''));
  };

  const handleUpload = async (file: File) => {
    setError(null);
    setUploadPct(0);
    try {
      const { url, mediaId } = await uploadImage(file, setUploadPct);
      const item: MediaItem = {
        id: mediaId || url,
        url,
        filename: file.name,
        alt: null,
        mime_type: file.type,
        size_bytes: file.size,
        created_at: new Date().toISOString(),
      };
      setItems((prev) => [item, ...prev.filter((p) => p.url !== url)]);
      select(item);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setUploadPct(null);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const saveAlt = async (item: MediaItem, alt: string): Promise<boolean> => {
    if (notConfigured || item.id === item.url) return true; // not stored in a library row
    setSavingAlt(true);
    try {
      const res = await fetch('/api/admin/media', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, alt }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Could not save ALT text');
      setItems((prev) => prev.map((p) => (p.id === item.id ? { ...p, alt } : p)));
      setSelected((s) => (s && s.id === item.id ? { ...s, alt } : s));
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save ALT text');
      return false;
    } finally {
      setSavingAlt(false);
    }
  };

  const removeFromLibrary = async (item: MediaItem) => {
    if (!confirm('Remove this image from the library? Pages already using it are not affected.')) return;
    const res = await fetch('/api/admin/media', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id }),
    });
    if (res.ok) {
      setItems((prev) => prev.filter((p) => p.id !== item.id));
      setSelected(null);
    } else {
      setError((await res.json().catch(() => ({}))).error || 'Could not remove image');
    }
  };

  const confirmPick = async () => {
    if (!selected) return;
    const alt = altDraft.trim();
    if (!alt) {
      setError('ALT text is required. Describe the image for screen readers and search engines.');
      return;
    }
    if (alt !== (selected.alt || '')) await saveAlt(selected, alt);
    onPick?.({ url: selected.url, alt });
  };

  const body = (
    <div className="flex flex-col gap-4" style={FONT}>
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          placeholder="Search by file name or ALT text…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="flex-1 min-w-[200px] px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-2 focus:ring-[#DF0011] outline-none"
          disabled={notConfigured}
        />
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPTED_IMAGE_TYPES}
          className="hidden"
          onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])}
        />
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          disabled={uploadPct !== null}
          className="px-4 py-2 rounded-lg text-white text-sm disabled:opacity-60"
          style={{ background: '#DF0011' }}
        >
          {uploadPct !== null ? `Uploading… ${uploadPct}%` : '⬆ Upload image'}
        </button>
      </div>

      {notConfigured && (
        <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
          The media library database table is not set up yet, so past uploads can&apos;t be listed. You can still
          upload a new image and use it.
        </p>
      )}
      {error && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">{error}</p>}

      <div className="grid grid-cols-1 md:grid-cols-[1fr_300px] gap-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 content-start max-h-[55vh] overflow-y-auto pr-1">
          {loading && <p className="col-span-full text-sm text-gray-500">Loading…</p>}
          {!loading && items.length === 0 && !notConfigured && (
            <p className="col-span-full text-sm text-gray-500">No images yet. Upload one to get started.</p>
          )}
          {items.map((item) => (
            <button
              type="button"
              key={item.id}
              onClick={() => select(item)}
              className={`relative aspect-square rounded-lg overflow-hidden border-2 bg-gray-100 ${
                selected?.id === item.id ? 'border-[#DF0011]' : 'border-transparent hover:border-gray-300'
              }`}
              title={item.alt || item.filename || item.url}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnails from arbitrary CDN paths */}
              <img src={item.url} alt={item.alt || ''} loading="lazy" className="w-full h-full object-cover" />
              {!item.alt && (
                <span className="absolute bottom-1 left-1 text-[10px] px-1.5 py-0.5 rounded bg-amber-500 text-white">
                  No ALT
                </span>
              )}
            </button>
          ))}
        </div>

        <aside className="border border-gray-200 rounded-lg p-3 text-sm self-start">
          {!selected ? (
            <p className="text-gray-500">Select an image to see its details{mode === 'pick' ? ' and insert it' : ''}.</p>
          ) : (
            <div className="flex flex-col gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={selected.url} alt={selected.alt || ''} className="w-full rounded" />
              <div className="text-xs text-gray-500 break-all">
                {selected.filename || selected.url.split('/').pop()} {formatBytes(selected.size_bytes)}
              </div>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-gray-700">
                  ALT text {mode === 'pick' && <span className="text-red-600">*</span>}
                </span>
                <textarea
                  value={altDraft}
                  onChange={(e) => setAltDraft(e.target.value)}
                  rows={3}
                  maxLength={300}
                  placeholder="e.g. Red FORLAND L5 truck parked at a Dubai warehouse"
                  className="px-2 py-1.5 border border-gray-300 rounded text-gray-900 focus:ring-2 focus:ring-[#DF0011] outline-none"
                />
              </label>
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(selected.url)}
                className="text-xs text-left underline text-gray-600"
              >
                Copy image URL
              </button>
              {mode === 'manage' ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={savingAlt || altDraft.trim() === (selected.alt || '') || notConfigured}
                    onClick={() => saveAlt(selected, altDraft.trim())}
                    className="flex-1 px-3 py-1.5 rounded bg-gray-900 text-white disabled:opacity-40"
                  >
                    {savingAlt ? 'Saving…' : 'Save ALT text'}
                  </button>
                  {!notConfigured && selected.id !== selected.url && (
                    <button
                      type="button"
                      onClick={() => removeFromLibrary(selected)}
                      className="px-3 py-1.5 rounded bg-red-600 text-white"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={confirmPick}
                  disabled={savingAlt}
                  className="px-3 py-2 rounded text-white disabled:opacity-60"
                  style={{ background: '#DF0011' }}
                >
                  Use this image
                </button>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );

  if (mode === 'manage') return body;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[60]" role="dialog" aria-modal="true">
      <div className="bg-white rounded-lg w-full max-w-5xl max-h-[92vh] overflow-y-auto shadow-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl" style={{ ...FONT, fontWeight: 400 }}>
            Media library
          </h2>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-700 text-xl" aria-label="Close">
            ✕
          </button>
        </div>
        {body}
      </div>
    </div>
  );
}
