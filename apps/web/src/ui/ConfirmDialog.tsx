import { useEffect, useRef } from "react";

export interface ConfirmDialogProps {
  readonly open: boolean;
  readonly deferredRequestId: string;
  readonly reasonCode: string;
  readonly targetLabel: string;
  readonly onConfirmFresh: () => void;
  readonly onCancel: () => void;
}

/**
 * Explicit user confirmation dialog triggered after a deferred selection (C31, S20).
 * Generates a fresh linked requestId only upon explicit user spatial confirmation.
 */
export function ConfirmDialog({
  open,
  deferredRequestId,
  reasonCode,
  targetLabel,
  onConfirmFresh,
  onCancel
}: ConfirmDialogProps) {
  const confirmBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (open) {
      confirmBtnRef.current?.focus();
    }
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="panel-card"
      style={{
        position: "fixed",
        right: "24px",
        bottom: "80px",
        maxWidth: "380px",
        zIndex: 60,
        boxShadow: "0 8px 24px rgba(21, 37, 56, 0.22)"
      }}
    >
      <h2 id="confirm-dialog-title" style={{ margin: "0 0 8px 0", fontSize: "15px" }}>
        Fresh View Confirmation Required
      </h2>
      <p className="muted-note" style={{ marginBottom: "12px" }}>
        Prior request <code>{deferredRequestId}</code> deferred ({reasonCode}) for{" "}
        <strong>{targetLabel}</strong>. Confirm with a fresh view snapshot to issue a linked request.
      </p>
      <div className="control-strip">
        <button
          ref={confirmBtnRef}
          type="button"
          className="btn btn--primary"
          onClick={onConfirmFresh}
        >
          Confirm Fresh View
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
