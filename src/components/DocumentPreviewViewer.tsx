import { useEffect, useState } from 'react';
import { ExternalLink, FileText, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { useSemlyStore } from '@/hooks/useSemlyStore';
import type { LocalDocumentMetadata } from '@/types/semly';

export function DocumentPreviewViewer({
  doc,
  label = 'Original Document',
}: {
  doc: LocalDocumentMetadata;
  label?: string;
}) {
  const { getDocumentBlobUrl } = useSemlyStore();
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    setLoading(true);

    void (async () => {
      const url = await getDocumentBlobUrl(doc.id);
      if (!active) {
        if (url) URL.revokeObjectURL(url);
        return;
      }
      createdUrl = url;
      setBlobUrl(url);
      setLoading(false);
    })();

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [doc.id, getDocumentBlobUrl]);

  const isPdf = doc.mimeType.toLowerCase().includes('pdf') || doc.displayName.toLowerCase().endsWith('.pdf');

  return (
    <div className="flex flex-col overflow-hidden rounded-[20px] border border-border-subtle bg-sunken">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle bg-surface px-3 py-2">
        <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-ink">
          <FileText className="h-3.5 w-3.5 shrink-0 text-accent-text" />
          <span className="truncate">{label}: {doc.displayName}</span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {!isPdf && (
            <>
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-ink-secondary hover:bg-subtle hover:text-ink"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="font-mono-data w-11 text-center text-[11px] text-muted tabular-nums-data">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-ink-secondary hover:bg-subtle hover:text-ink"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Reset zoom"
                onClick={() => setZoom(1)}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-ink-secondary hover:bg-subtle hover:text-ink"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          {blobUrl && (
            <button
              type="button"
              aria-label="Open original document in new tab"
              onClick={() => window.open(blobUrl, '_blank', 'noopener,noreferrer')}
              className="inline-flex h-8 items-center gap-1 rounded-[6px] px-2 text-xs font-medium text-accent-text hover:bg-accent-subtle"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Open</span>
            </button>
          )}
        </div>
      </div>

      <div className="max-h-[32rem] min-h-[16rem] overflow-auto p-3">
        {loading ? (
          <div className="flex h-60 items-center justify-center text-xs text-muted">
            Loading original document from device...
          </div>
        ) : !blobUrl ? (
          <div className="flex h-60 items-center justify-center text-center text-xs text-muted">
            Original file preview is not available on this device.
          </div>
        ) : isPdf ? (
          <iframe
            src={blobUrl}
            title={doc.displayName}
            className="h-[28rem] w-full rounded-[8px] border border-border-subtle bg-white"
          />
        ) : (
          <div className="flex justify-center">
            <img
              src={blobUrl}
              alt={doc.displayName}
              style={{ width: `${zoom * 100}%`, maxWidth: 'none' }}
              className="h-auto rounded-[8px] border border-border-subtle object-contain"
            />
          </div>
        )}
      </div>
    </div>
  );
}
