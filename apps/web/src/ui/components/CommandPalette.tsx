import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { APP_ROUTES, type AppRouteId } from "../routes";

export interface PaletteCommand {
  readonly id: string;
  readonly category: "Workspace" | "View" | "Action";
  readonly label: string;
  readonly detail: string;
  readonly shortcut?: string;
  readonly run: () => void;
}

export function CommandPalette({
  open,
  theme,
  onClose,
  onNavigate,
  onNavigateHome,
  onToggleTheme
}: {
  open: boolean;
  theme: "light" | "dark";
  onClose: () => void;
  onNavigate: (routeId: AppRouteId) => void;
  onNavigateHome: () => void;
  onToggleTheme: () => void;
}) {
  if (!open) return null;
  return (
    <CommandPaletteDialog
      theme={theme}
      onClose={onClose}
      onNavigate={onNavigate}
      onNavigateHome={onNavigateHome}
      onToggleTheme={onToggleTheme}
    />
  );
}

function CommandPaletteDialog({
  theme,
  onClose,
  onNavigate,
  onNavigateHome,
  onToggleTheme
}: {
  theme: "light" | "dark";
  onClose: () => void;
  onNavigate: (routeId: AppRouteId) => void;
  onNavigateHome: () => void;
  onToggleTheme: () => void;
}) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const commands = useMemo<readonly PaletteCommand[]>(
    () => [
      {
        id: "cmd-home",
        category: "View",
        label: "Atelier Overview & Editorial Showcase",
        detail: "Return to the architectural landing page (/)",
        shortcut: "00",
        run: onNavigateHome
      },
      ...APP_ROUTES.map((route, idx) => ({
        id: `cmd-route-${route.id}`,
        category: "Workspace" as const,
        label: route.label,
        detail: `${route.modeLabel} (${route.path})`,
        shortcut: String(idx + 1).padStart(2, "0"),
        run: () => onNavigate(route.id)
      })),
      {
        id: "cmd-theme",
        category: "Action",
        label: `Switch Color Theme to ${theme === "light" ? "Dark" : "Light"}`,
        detail: "Toggle warm limestone paper and nocturnal charcoal surfaces",
        shortcut: "T",
        run: onToggleTheme
      }
    ],
    [onNavigate, onNavigateHome, onToggleTheme, theme]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(q) ||
        cmd.detail.toLowerCase().includes(q) ||
        cmd.category.toLowerCase().includes(q)
    );
  }, [commands, query]);

  const clampedIndex = filtered.length === 0 ? 0 : Math.min(selectedIndex, filtered.length - 1);

  useEffect(() => {
    const id = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 10);
    return () => window.clearTimeout(id);
  }, []);

  const execute = (cmd: PaletteCommand | undefined) => {
    if (!cmd) return;
    cmd.run();
    onClose();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key === "ArrowDown" && filtered.length > 0) {
      event.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % filtered.length);
      return;
    }
    if (event.key === "ArrowUp" && filtered.length > 0) {
      event.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
      return;
    }
    if (event.key === "Enter" && filtered.length > 0) {
      event.preventDefault();
      execute(filtered[clampedIndex]);
    }
  };

  return (
    <div
      className="palette-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Quick Studio Navigation Palette"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={handleKeyDown}
    >
      <div className="palette-dialog">
        <div className="palette-dialog__search">
          <span className="palette-dialog__prompt" aria-hidden="true">
            /
          </span>
          <input
            ref={inputRef}
            type="search"
            className="palette-dialog__input"
            placeholder="Jump to workspace, architectural spec, or toggle theme..."
            value={query}
            aria-label="Filter navigation commands"
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
          />
          <button type="button" className="btn" onClick={onClose} style={{ minHeight: "32px" }}>
            Esc
          </button>
        </div>

        <ul className="palette-dialog__list" role="listbox" aria-label="Available commands">
          {filtered.length === 0 ? (
            <li className="palette-dialog__empty">
              No matching command for &ldquo;{query}&rdquo;.
            </li>
          ) : (
            filtered.map((cmd, idx) => {
              const active = idx === clampedIndex;
              return (
                <li key={cmd.id} role="option" aria-selected={active}>
                  <button
                    type="button"
                    className={
                      active
                        ? "palette-dialog__item palette-dialog__item--active"
                        : "palette-dialog__item"
                    }
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => execute(cmd)}
                  >
                    <div className="palette-dialog__item-main">
                      <span className="palette-dialog__cat">{cmd.category}</span>
                      <span className="palette-dialog__label">{cmd.label}</span>
                      <span className="palette-dialog__detail">{cmd.detail}</span>
                    </div>
                    {cmd.shortcut && (
                      <kbd className="palette-dialog__kbd">{cmd.shortcut}</kbd>
                    )}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
