import { useCallback, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** The upload rules used everywhere in the app (the server checks them again, by file content). */
export const UPLOAD_ACCEPT = 'application/pdf,image/png,image/jpeg,.pdf,.png,.jpg,.jpeg';
export const UPLOAD_TYPES = ['application/pdf', 'image/png', 'image/jpeg'];
export const UPLOAD_MAX_BYTES = 10 * 1024 * 1024;
export const UPLOAD_HINT = 'PDF, JPG or PNG, up to 10 MB';

/** Returns an error message for a file that breaks the rules, or null when it is fine. */
export const checkUpload = (f: File): string | null => {
  if (!UPLOAD_TYPES.includes(f.type)) return 'Please choose a PDF, JPG or PNG file.';
  if (f.size > UPLOAD_MAX_BYTES) return 'That file is larger than 10 MB. Please choose a smaller one.';
  return null;
};

const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types || []).includes('Files');

/**
 * Lets any element accept a file dragged from the desktop. Spread `dropProps` on the element and use `isOver`
 * for the highlight. Only file drags react (dragging text or links does nothing). Only the first file is taken.
 * Drag and drop is an extra: every place that uses it also keeps a normal, keyboard-usable "Choose file" button.
 */
export const useFileDrop = (onFile: (file: File) => void, disabled = false) => {
  const [isOver, setIsOver] = useState(false);
  const depth = useRef(0); // dragenter/leave fire for every child element; count them so the highlight doesn't flicker
  const onDragEnter = useCallback((e: DragEvent) => {
    if (disabled || !hasFiles(e)) return;
    e.preventDefault();
    depth.current += 1;
    setIsOver(true);
  }, [disabled]);
  const onDragOver = useCallback((e: DragEvent) => {
    if (disabled || !hasFiles(e)) return;
    e.preventDefault(); // required, or the browser opens the file instead of dropping it here
    e.dataTransfer.dropEffect = 'copy';
  }, [disabled]);
  const onDragLeave = useCallback((e: DragEvent) => {
    if (disabled || !hasFiles(e)) return;
    depth.current = Math.max(0, depth.current - 1);
    if (depth.current === 0) setIsOver(false);
  }, [disabled]);
  const onDrop = useCallback((e: DragEvent) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth.current = 0;
    setIsOver(false);
    if (disabled) return;
    const f = e.dataTransfer.files?.[0];
    if (f) onFile(f);
  }, [disabled, onFile]);
  return { isOver, dropProps: { onDragEnter, onDragOver, onDragLeave, onDrop } };
};

interface FileDropZoneProps {
  /** Called with the chosen or dropped file (null when cleared). The caller checks it, e.g. with checkUpload. */
  onFile: (file: File | null) => void;
  file: File | null;
  disabled?: boolean;
  accept?: string;
  /** Ids for the label and help text, so screen readers announce what the file is for. */
  labelledBy?: string;
  describedBy?: string;
  error?: string;
  className?: string;
  children?: ReactNode;
  /** Show a Remove button next to the chosen file (calls onFile(null)). */
  removable?: boolean;
}

export const formatBytes = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

/**
 * A file picker that also accepts drag and drop on desktop: a dashed area with "Drag a file here or Choose file".
 * On phones and tablets (no fine pointer) it is just the button and the file name.
 */
export const FileDropZone = ({ onFile, file, disabled = false, accept = UPLOAD_ACCEPT, labelledBy, describedBy, error, className, children, removable = false }: FileDropZoneProps) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { isOver, dropProps } = useFileDrop((f) => onFile(f), disabled);
  return (
    <div
      {...dropProps}
      className={cn(
        'rounded-lg transition-colors duration-150',
        '[@media(hover:hover)_and_(pointer:fine)]:border-2 [@media(hover:hover)_and_(pointer:fine)]:border-dashed [@media(hover:hover)_and_(pointer:fine)]:px-4 [@media(hover:hover)_and_(pointer:fine)]:py-5',
        isOver ? 'border-misa-blue bg-misa-info-tint/60' : 'border-misa-line bg-transparent',
        error && !isOver && 'border-misa-danger/50',
        disabled && 'opacity-60',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-3 [@media(hover:hover)_and_(pointer:fine)]:justify-center [@media(hover:hover)_and_(pointer:fine)]:text-center">
        <span aria-hidden="true" className="hidden text-sm text-misa-muted [@media(hover:hover)_and_(pointer:fine)]:inline">
          {isOver ? 'Drop the file to attach it' : 'Drag a file here, or'}
        </span>
        <Button type="button" variant="outline" onClick={() => inputRef.current?.click()} disabled={disabled}>
          <Upload className="mr-2 h-4 w-4" aria-hidden="true" />
          {file ? 'Choose a different file' : 'Choose file'}
        </Button>
        <span className="min-w-0 basis-full break-all text-sm text-misa-ink [@media(hover:hover)_and_(pointer:fine)]:basis-auto">
          {file ? <>{file.name} <span className="text-misa-muted">({formatBytes(file.size)})</span></> : <span className="text-misa-muted">No file chosen</span>}
        </span>
        {file && removable && !disabled && (
          <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-misa-muted hover:text-misa-danger" onClick={() => onFile(null)} aria-label={`Remove ${file.name}`}>
            <X className="mr-1 h-4 w-4" aria-hidden="true" /> Remove
          </Button>
        )}
      </div>
      {children}
      <input
        ref={inputRef}
        type="file"
        className="sr-only"
        tabIndex={-1}
        accept={accept}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; /* cancelling the dialog keeps the current file */ }}
      />
    </div>
  );
};

/**
 * Wraps an existing row (e.g. one required document) so a file can be dropped anywhere on it. The row keeps its own
 * Upload button; while a file is dragged over it, it gets a dashed blue outline and a "Drop to attach" label.
 */
export const FileDropTarget = ({ onFile, disabled = false, className, children, label = 'Drop to attach' }: {
  onFile: (file: File) => void; disabled?: boolean; className?: string; children: ReactNode; label?: string;
}) => {
  const { isOver, dropProps } = useFileDrop(onFile, disabled);
  return (
    <div {...dropProps} className={cn('relative transition-colors duration-150', isOver && 'border-dashed !border-misa-blue bg-misa-info-tint/50', className)}>
      {children}
      {isOver && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-[inherit] bg-misa-info-tint/80 text-sm font-medium text-misa-blue">
          {label}
        </span>
      )}
    </div>
  );
};
