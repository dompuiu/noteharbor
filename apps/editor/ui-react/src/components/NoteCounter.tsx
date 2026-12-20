import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";

// The previous/next arrows plus the position counter, shared by the Note
// Editor and the Note slideshow. It is deliberately dumb about routing: the
// Caller passes the position, the total, the labels, and what should happen
// When a control is used. The first number can be typed into to jump, which
// Is the only state the component keeps: whether the value is being edited,
// And the digits typed so far. A caller counting something other than notes
// (the Image popover counts images) passes the counted noun so the pill names
// Its domain.
interface NoteCounterProps {
  addMode?: boolean;
  canGoNext?: boolean;
  canGoPrevious?: boolean;
  counterTitle?: string;
  countNoun?: string;
  jumpLabel?: string;
  nextLabel?: string;
  onJump?: (position: number | null) => void;
  onNext?: () => void;
  onPrevious?: () => void;
  position?: number | null;
  previousLabel?: string;
  separator?: string;
  showArrows?: boolean;
  total?: number;
  valueRole?: "textbox" | "spinbutton";
  variant?: "light" | "dark";
}

const clampPosition = function clampPosition(
    value: number,
    total: number,
  ): number | null {
    if (!Number.isFinite(value)) {
      return null;
    }

    return Math.min(Math.max(value, 1), total);
  },
  NoteCounter = function NoteCounter({
    addMode = false,
    canGoNext = true,
    canGoPrevious = true,
    counterTitle,
    countNoun,
    jumpLabel = "Note position",
    nextLabel = "Edit next note",
    onJump,
    onNext,
    onPrevious,
    position = null,
    previousLabel = "Edit previous note",
    separator = " / ",
    showArrows = true,
    total = 0,
    valueRole = "textbox",
    variant = "light",
  }: NoteCounterProps) {
    const [editing, setEditing] = useState(false),
      [draft, setDraft] = useState(""),
      inputRef = useRef<HTMLInputElement>(null),
      editable = typeof onJump === "function" && total > 0,
      showArrowControls = showArrows && total > 0,
      currentPosition = addMode
        ? "?"
        : position == null
          ? "-"
          : String(position);

    useEffect(() => {
      if (!editing) {
        return;
      }

      inputRef.current?.focus();
    }, [editing]);

    let beginEdit = function beginEdit() {
        if (!editable || editing) {
          return;
        }

        setDraft("");
        setEditing(true);
      },
      commitJump = function commitJump() {
        const parsedValue = Number.parseInt(draft, 10);
        setEditing(false);

        if (!Number.isFinite(parsedValue)) {
          return;
        }

        onJump?.(clampPosition(parsedValue, total));
      },
      handleInputKeyDown = function handleInputKeyDown(
        event: ReactKeyboardEvent<HTMLInputElement>,
      ) {
        if (event.key === "Enter") {
          event.preventDefault();
          commitJump();
          return;
        }

        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          setEditing(false);
          return;
        }

        // While the number has focus the arrows move the caret instead of
        // Navigating; keep the key away from the screen-level handlers.
        if (
          event.key.startsWith("Arrow") ||
          event.key === "Home" ||
          event.key === "End"
        ) {
          event.stopPropagation();
        }
      };

    {
      const rootClassName =
          variant === "dark"
            ? "counter-pill note-counter note-counter--dark"
            : `note-nav-group note-counter${addMode ? " note-counter--add" : ""}`,
        valueClassName = [
          variant === "light" ? "note-nav-counter" : null,
          "note-counter-value",
          addMode ? "note-counter-value--add" : null,
        ]
          .filter(Boolean)
          .join(" "),
        // The number alone is the editable value; the total stays beside it so a
        // Textbox never exposes "3 / 12" as its value. A positional caller (the
        // Image popover's page counter) asks for a spinbutton instead, so assistive
        // Tech hears a position rather than an anonymous text field.
        spinbuttonProps =
          valueRole === "spinbutton"
            ? {
                "aria-valuemax": total,
                "aria-valuemin": 1,
                "aria-valuenow": position ?? 1,
                "aria-valuetext": `${position ?? 1} of ${total}`,
              }
            : null,
        editableProps =
          editable && !editing
            ? {
                "aria-label": jumpLabel,
                ...spinbuttonProps,
                className: "note-counter-value--editable",
                onClick: beginEdit,
                onFocus: beginEdit,
                role: valueRole,
                tabIndex: 0,
              }
            : null;

      return (
        <div className={rootClassName}>
          {showArrowControls ? (
            <button
              aria-label={previousLabel}
              className="icon-link note-nav-arrow"
              disabled={!canGoPrevious}
              onClick={onPrevious}
              title="Previous note (Alt+←)"
              type="button"
            >
              <svg
                aria-hidden="true"
                height="16"
                viewBox="0 0 24 24"
                width="16"
              >
                <path
                  d="M15 6l-6 6 6 6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                />
              </svg>
            </button>
          ) : null}
          <span className={valueClassName} title={counterTitle}>
            {countNoun ? (
              <span className="note-counter-label">{countNoun}</span>
            ) : null}
            <span {...editableProps}>
              {editing ? (
                <input
                  aria-label={jumpLabel}
                  className="note-counter-input"
                  data-note-counter-input="true"
                  inputMode="numeric"
                  onBlur={() => setEditing(false)}
                  onChange={(event) =>
                    setDraft(event.target.value.replaceAll(/\D/g, ""))
                  }
                  onKeyDown={handleInputKeyDown}
                  placeholder={currentPosition}
                  ref={inputRef}
                  value={draft}
                />
              ) : (
                currentPosition
              )}
            </span>
            {`${separator}${total}`}
          </span>
          {showArrowControls ? (
            <button
              aria-label={nextLabel}
              className="icon-link note-nav-arrow"
              disabled={!canGoNext}
              onClick={onNext}
              title="Next note (Alt+→)"
              type="button"
            >
              <svg
                aria-hidden="true"
                height="16"
                viewBox="0 0 24 24"
                width="16"
              >
                <path
                  d="M9 6l6 6-6 6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                />
              </svg>
            </button>
          ) : null}
        </div>
      );
    }
  };

export { NoteCounter };
