# VeriSpan-AR Accessibility & Responsive Verification (`C37`)

## 1. Implemented Accessibility Guarantees
1. **Keyboard Navigation & Focus Management:**
   - Top-of-page `.skip-link` jumps straight to `#main-content`.
   - High-contrast 3px `:focus-visible` outlines on every button, route item, form control, and witness inspector row (`forced-colors: active` fallback included).
   - Arrow-key (`ArrowUp`/`ArrowDown`) navigation in the primary workspace sidebar (`AppShell.tsx`) and in the Inspector's leaf witness listbox (`Inspector.tsx`).
2. **Screen-Reader Semantics & Non-Color Encoding:**
   - Polite `aria-live="polite"` announcement banner in `AppShell.tsx` communicates active workspace mode switches (`LIVE CAMERA`, `SIMULATED`, `REPLAY · OFFLINE`).
   - Status badges (`ModeBadge`, `MarkerStatus`), `DecisionCard`, and `WitnessOverlay` combine explicit text prefixes (`[OK]`, `[AMB]`, `[UNK]`, `[INV]`, `[SIM]`, `[ERR]`) and SVG diagonal hatch / dashed / dotted patterns so meaning is never conveyed by color alone.
3. **Motion, Camera & Privacy Controls:**
   - Zero auto-playing camera stream (`StudioViewport` requires explicit user click on Start Camera).
   - Zero auto-playing timeline animation (`Lab` and `Replay` default to paused / step-by-step control).
   - `@media (prefers-reduced-motion: reduce)` disables CSS transitions and animations.
4. **Responsive Layout & Zoom Support:**
   - 3-column desktop shell collapses to inspector drawer (`< 1100px`) and mobile stacked drawers (`< 768px`) without horizontal overflow (`scrollWidth <= innerWidth`).
   - Verified under desktop (`1440x900`), mobile (`390x844`), and 200% zoom equivalent (`720x450` viewport / `2x` text scale).

## 2. Verification Notes
- Automated Playwright QA (`apps/web/e2e/app-shell.spec.ts`) covers keyboard traversal, inspector drawer navigation, witness overlay pointer-through, viewport resize invalidation, replay JSONL load, dense shelving selection, mobile drawer + dark theme toggle, and 200% zoom layout with zero horizontal overflow and zero uncaught page errors.
- Manual contrast & assistive-device audit: Light/Dark palette tokens use dark navy `#152538` on `#F5F8FB` and `#E9EFF6` on `#0F1824`; assistive screen-reader pass remains manual owner sign-off.
