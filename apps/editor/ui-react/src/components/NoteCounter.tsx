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
  onJump?: (position: number | undefined) => void;
  onNext?: () => void;
  onPrevious?: () => void;
  position?: number;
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
  ): number | undefined {
    if (!Number.isFinite(value)) {
      return undefined;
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
    position,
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
      showArrowControls = showArrows && total > 0;
    let currentPosition, beginEdit, commitJump, handleInputKeyDown;
    if (addMode) {
      currentPosition = "?";
    } else {
      if (position == undefined) {
        currentPosition = "-";
      } else {
        currentPosition = String(position);
      }
    }

    useEffect(() => {
      if (!editing) {
        return;
      }

      inputRef.current?.focus();
    }, [editing]);

    beginEdit = function beginEdit() {
      if (!editable || editing) {
        return;
      }

      setDraft("");
      setEditing(true);
    };
    commitJump = function commitJump() {
      const parsedValue = Number.parseInt(draft, 10);
      setEditing(false);

      if (!Number.isFinite(parsedValue)) {
        return;
      }

      onJump?.(clampPosition(parsedValue, total));
    };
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
      let rootClassName,
        valueClassName,
        spinbuttonProps,
        editableProps,
        value2,
        value3,
        content;
      if (variant === "dark") {
        rootClassName = "counter-pill note-counter note-counter--dark";
      } else {
        let text;
        if (addMode) {
          text = " note-counter--add";
        } else {
          text = "";
        }
        rootClassName = `note-nav-group note-counter${text}`;
      }

      if (variant === "light") {
        value2 = "note-nav-counter";
      } else {
        value2 = undefined;
      }

      if (addMode) {
        value3 = "note-counter-value--add";
      } else {
        value3 = undefined;
      }
      valueClassName = [value2, "note-counter-value", value3]
        .filter(Boolean)
        .join(" ");
      // The number alone is the editable value; the total stays beside it so a
      // Textbox never exposes "3 / 12" as its value. A positional caller (the
      // Image popover's page counter) asks for a spinbutton instead, so assistive
      // Tech hears a position rather than an anonymous text field.
      if (valueRole === "spinbutton") {
        spinbuttonProps = {
          "aria-valuemax": total,
          "aria-valuemin": 1,
          "aria-valuenow": position ?? 1,
          "aria-valuetext": `${position ?? 1} of ${total}`,
        };
      } else {
        spinbuttonProps = undefined;
      }

      if (editable && !editing) {
        editableProps = {
          "aria-label": jumpLabel,
          ...spinbuttonProps,
          className: "note-counter-value--editable",
          onClick: beginEdit,
          onFocus: beginEdit,
          role: valueRole,
          tabIndex: 0,
        };
      } else {
        editableProps = undefined;
      }

      if (editing) {
        content = (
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
        );
      } else {
        content = currentPosition;
      }
      return (
        <div className={rootClassName}>
          {Boolean(showArrowControls) && (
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
          )}
          <span className={valueClassName} title={counterTitle}>
            {Boolean(countNoun) && (
              <span className="note-counter-label">{countNoun}</span>
            )}
            <span {...editableProps}>{content}</span>
            {`${separator}${total}`}
          </span>
          {Boolean(showArrowControls) && (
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
          )}
        </div>
      );
    }
  };

export { NoteCounter };
