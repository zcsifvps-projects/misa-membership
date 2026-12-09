import { useEffect, useState } from 'react';
import { Download, ExternalLink, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** A file the person just picked (nothing uploaded yet)... */
  file?: File | null;
  /** ...or a document already stored on the server (fetched with the sign-in token, so only its owner or an admin can open it). */
  docId?: string | null;
  fileName?: string;
}

/** Previews a PDF or image inside a window. Used before uploading and for stored documents. */
export const DocumentPreviewDialog = ({ open, onOpenChange, title, file, docId, fileName }: Props) => {
  const [url, setUrl] = useState<string | null>(null);
  const [mime, setMime] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    let objectUrl: string | null = null;
    let cancelled = false;
    setUrl(null); setError(''); setMime('');

    (async () => {
      try {
        if (file) {
          objectUrl = URL.createObjectURL(file);
          if (!cancelled) { setUrl(objectUrl); setMime(file.type || ''); }
        } else if (docId) {
          setLoading(true);
          const res = await fetch(`${API_BASE}/documents/file/${docId}`, { headers: { Authorization: `Bearer ${localStorage.getItem('authToken')}` } });
          if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Could not open this document');
          const blob = await res.blob();
          objectUrl = URL.createObjectURL(blob);
          if (!cancelled) { setUrl(objectUrl); setMime(blob.type || ''); }
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Could not open this document');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [open, file, docId]);

  const name = fileName || file?.name || 'document';
  const isImage = mime.startsWith('image/');
  const isPdf = mime === 'application/pdf' || /\.pdf$/i.test(name);

  const download = () => {
    if (!url) return;
    const a = document.createElement('a');
    a.href = url; a.download = name; a.click();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[88vh] max-w-4xl flex-col gap-3 p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="pr-6 text-base sm:text-lg">{title}</DialogTitle>
          <DialogDescription className="truncate">{name}</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-auto rounded-md border bg-gray-50">
          {loading && <div className="flex h-full items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>}
          {error && <p className="p-6 text-sm text-red-600" role="alert">{error}</p>}
          {url && isImage && <img src={url} alt={title} className="mx-auto max-h-full max-w-full object-contain" />}
          {url && !isImage && isPdf && <iframe src={url} title={title} className="h-full w-full" />}
          {url && !isImage && !isPdf && <p className="p-6 text-sm text-gray-600">This file type cannot be shown here. Use Download.</p>}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-gray-500">On some phones a PDF will not show in this window: use Open in new tab or Download.</p>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" disabled={!url} onClick={() => url && window.open(url, '_blank', 'noopener')}><ExternalLink className="mr-1 h-4 w-4" />Open in new tab</Button>
            <Button type="button" size="sm" disabled={!url} onClick={download}><Download className="mr-1 h-4 w-4" />Download</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
