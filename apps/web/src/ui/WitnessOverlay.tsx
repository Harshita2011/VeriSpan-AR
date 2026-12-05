import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { AdaptiveWitnessTree } from "@verispan/core";
import type { WitnessStatus } from "@verispan/schema";
import { collectLeafWitnesses, isOverlayInvalidatedByResize } from "./witnessHelpers";

function statusShortLabel(status: WitnessStatus): string {
  switch (status) {
    case "CERTIFIED":
      return "OK";
    case "AMBIGUOUS":
      return "AMB";
    case "UNKNOWN":
      return "UNK";
    case "INVALIDATED":
      return "INV";
  }
}

export function WitnessOverlay({
  witnessTree,
  visible,
  selectedWitnessId,
  forceInvalidated = false
}: {
  witnessTree: AdaptiveWitnessTree | null;
  visible: boolean;
  selectedWitnessId?: string | null | undefined;
  forceInvalidated?: boolean | undefined;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [observedSize, setObservedSize] = useState<{
    forSig: string;
    baselineWidth: number;
    baselineHeight: number;
    currentWidth: number;
    currentHeight: number;
  } | null>(null);

  const treeSig = witnessTree ? `${witnessTree.candidateSignature}:${witnessTree.nodeCount}` : "none";

  useEffect(() => {
    if (!visible || !witnessTree) return;
    const el = overlayRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.round(entry.contentRect.width);
      const h = Math.round(entry.contentRect.height);
      if (w <= 0 || h <= 0) return;
      setObservedSize((prev) => {
        if (!prev || prev.forSig !== treeSig) {
          return {
            forSig: treeSig,
            baselineWidth: w,
            baselineHeight: h,
            currentWidth: w,
            currentHeight: h
          };
        }
        return { ...prev, currentWidth: w, currentHeight: h };
      });
    });

    ro.observe(el);
    return () => ro.disconnect();
  }, [treeSig, visible, witnessTree]);

  const leaves = useMemo(() => collectLeafWitnesses(witnessTree), [witnessTree]);

  if (!visible || !witnessTree) {
    return null;
  }

  const resizedMismatch =
    observedSize !== null &&
    observedSize.forSig === treeSig &&
    isOverlayInvalidatedByResize(
      { width: observedSize.baselineWidth, height: observedSize.baselineHeight },
      { width: observedSize.currentWidth, height: observedSize.currentHeight }
    );

  const invalidated = forceInvalidated || resizedMismatch;
  const { width, height } = witnessTree.viewport;

  return (
    <div
      ref={overlayRef}
      data-testid="witness-overlay"
      data-invalidated={invalidated ? "true" : "false"}
      aria-label="Computed geometric witness overlay"
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        zIndex: 2,
        overflow: "hidden"
      }}
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        style={{ width: "100%", height: "100%", display: "block", pointerEvents: "none" }}
      >
        <defs>
          <pattern
            id={`${uid}-amb`}
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="8" height="8" fill="rgba(184, 107, 0, 0.08)" />
            <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(184, 107, 0, 0.45)" strokeWidth="2" />
          </pattern>
          <pattern
            id={`${uid}-unk`}
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-45)"
          >
            <rect width="8" height="8" fill="rgba(92, 108, 128, 0.12)" />
            <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(92, 108, 128, 0.48)" strokeWidth="2" />
          </pattern>
        </defs>

        {leaves.map((leaf) => {
          const w = leaf.tile.x1 - leaf.tile.x0;
          const h = leaf.tile.y1 - leaf.tile.y0;
          const effectiveStatus: WitnessStatus = invalidated ? "INVALIDATED" : leaf.status;
          const isSelected = selectedWitnessId === leaf.witnessId;

          const fill =
            effectiveStatus === "CERTIFIED"
              ? "rgba(8, 126, 131, 0.14)"
              : effectiveStatus === "AMBIGUOUS"
                ? `url(#${uid}-amb)`
                : effectiveStatus === "UNKNOWN"
                  ? `url(#${uid}-unk)`
                  : "rgba(180, 35, 24, 0.12)";

          const stroke =
            effectiveStatus === "CERTIFIED"
              ? "#087E83"
              : effectiveStatus === "AMBIGUOUS"
                ? "#B86B00"
                : effectiveStatus === "UNKNOWN"
                  ? "#5C6C80"
                  : "#B42318";

          const dashArray =
            effectiveStatus === "CERTIFIED"
              ? undefined
              : effectiveStatus === "AMBIGUOUS"
                ? "5 3"
                : effectiveStatus === "UNKNOWN"
                  ? "2 3"
                  : "2 2";

          return (
            <g key={leaf.witnessId}>
              <rect
                x={leaf.tile.x0 + 0.5}
                y={leaf.tile.y0 + 0.5}
                width={Math.max(0.5, w - 1)}
                height={Math.max(0.5, h - 1)}
                fill={fill}
                stroke={stroke}
                strokeWidth={isSelected ? 2.2 : 1}
                strokeDasharray={dashArray}
              />
              {w >= 34 && h >= 18 && (
                <text
                  x={leaf.tile.x0 + 4}
                  y={leaf.tile.y0 + 12}
                  fontSize="9"
                  fontFamily="monospace"
                  fontWeight="700"
                  fill={stroke}
                >
                  {statusShortLabel(effectiveStatus)}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div
        style={{
          position: "absolute",
          left: "8px",
          bottom: "8px",
          padding: "2px 8px",
          borderRadius: "999px",
          fontSize: "11px",
          fontWeight: 600,
          background: invalidated ? "rgba(180, 35, 24, 0.9)" : "rgba(15, 23, 42, 0.78)",
          color: "#FFFFFF",
          pointerEvents: "none"
        }}
      >
        {invalidated
          ? "INVALIDATED · Viewport resized (recompute required)"
          : `Witnesses only (not user intent) · ${leaves.length} tiles`}
      </div>
    </div>
  );
}
