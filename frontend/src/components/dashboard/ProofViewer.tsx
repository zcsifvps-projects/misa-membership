import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { memberService } from '@/services/memberService';

interface ProofViewerProps {
  docId: string | null;
  mimeType?: string | null;
  title?: string;
  onClose: () => void;
}

/** Shows one proof of payment through a short-lived link (15 minutes, one document). Finance and admin only. */
export const ProofViewer = ({ docId, mimeType, title, onClose }: ProofViewerProps) => {
  const [src, setSrc] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setSrc(''); setError('');
    if (!docId) return;
    let live = true;
    memberService.getDocumentLinks([docId])
      .then((links) => {
        if (!live) return;
        const token = links[docId];
        if (token) setSrc(`/api/documents/file/${docId}?ft=${encodeURIComponent(token)}`);
        else setError('You do not have access to this file.');
      })
      .catch(() => { if (live) setError('The proof could not be opened. Please try again.'); });
    return () => { live = false; };
  }, [docId]);

  return (
    <Dialog open={!!docId} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{title || 'Proof of payment'}</DialogTitle>
          <DialogDescription>Check the amount, the date and the reference number against MISA’s bank or mobile-money records.</DialogDescription>
        </DialogHeader>
        {error ? (
          <p role="alert" className="rounded-md border border-misa-danger/25 bg-misa-danger-tint px-3 py-2 text-sm text-misa-danger">{error}</p>
        ) : !src ? (
          <p role="status" className="py-8 text-center text-sm text-misa-muted">Opening…</p>
        ) : mimeType === 'application/pdf' ? (
          <iframe src={src} title="Proof of payment" className="h-[70vh] w-full rounded-md border border-misa-line" />
        ) : (
          <img src={src} alt="Proof of payment" className="mx-auto max-h-[70vh] max-w-full rounded-md border border-misa-line object-contain" />
        )}
        {src && <div className="text-right"><Button asChild variant="outline" size="sm"><a href={src} target="_blank" rel="noopener noreferrer">Open in a new tab</a></Button></div>}
      </DialogContent>
    </Dialog>
  );
};
