import type { KeyboardEvent as ReactKeyboardEvent, RefObject } from "react";
import { useEffect, useRef, useState } from "react";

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

interface NoteCounterEditingOptions {
  addMode: boolean;
  onJump?: (position: number | undefined) => void;
  position?: number;
  total: number;
}

interface NoteCounterEditing {
  beginEdit: () => void;
  currentPosition: string;
  draft: string;
  editable: boolean;
  editing: boolean;
  handleInputKeyDown: (event: ReactKeyboardEvent<HTMLInputElement>) => void;
  inputRef: RefObject<HTMLInputElement | null>;
  setDraft: (draft: string) => void;
  setEditing: (editing: boolean) => void;
}

interface SpinbuttonProps {
  "aria-valuemax": number;
  "aria-valuemin": number;
  "aria-valuenow": number;
  "aria-valuetext": string;
}

interface EditableCounterPropsOptions {
  beginEdit: () => void;
  editable: boolean;
  editing: boolean;
  jumpLabel: string;
  spinbuttonProps: SpinbuttonProps | undefined;
  valueRole: "textbox" | "spinbutton";
}

interface NoteCounterContentOptions {
  currentPosition: string;
  draft: string;
  editing: boolean;
  handleInputKeyDown: (event: ReactKeyboardEvent<HTMLInputElement>) => void;
  inputRef: RefObject<HTMLInputElement | null>;
  jumpLabel: string;
  setDraft: (draft: string) => void;
  setEditing: (editing: boolean) => void;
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
  formatCurrentPosition = function formatCurrentPosition(
    addMode: boolean,
    position: number | undefined,
  ): string {
    if (addMode) {
      return "?";
    }
    if (position == undefined) {
      return "-";
    }
    return String(position);
  },
  stopCaretArrowPropagation = function stopCaretArrowPropagation(
    event: ReactKeyboardEvent<HTMLInputElement>,
  ): void {
    if (
      event.key.startsWith("Arrow") ||
      event.key === "Home" ||
      event.key === "End"
    ) {
      event.stopPropagation();
    }
  },
  useNoteCounterEditing = function useNoteCounterEditing({
    addMode,
    onJump,
    position,
    total,
  }: NoteCounterEditingOptions): NoteCounterEditing {
    const [editing, setEditing] = useState(false),
      [draft, setDraft] = useState(""),
      inputRef = useRef<HTMLInputElement>(null),
      editable = typeof onJump === "function" && total > 0,
      beginEdit = function beginEdit() {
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
        stopCaretArrowPropagation(event);
      };

    useEffect(() => {
      if (!editing) {
        return;
      }

      inputRef.current?.focus();
    }, [editing]);

    return {
      beginEdit,
      currentPosition: formatCurrentPosition(addMode, position),
      draft,
      editable,
      editing,
      handleInputKeyDown,
      inputRef,
      setDraft,
      setEditing,
    };
  },
  noteCounterRootClassName = function noteCounterRootClassName(
    variant: "light" | "dark",
    addMode: boolean,
  ): string {
    if (variant === "dark") {
      return "counter-pill note-counter note-counter--dark";
    }
    if (addMode) {
      return "note-nav-group note-counter note-counter--add";
    }
    return "note-nav-group note-counter";
  },
  noteCounterValueClassName = function noteCounterValueClassName(
    variant: "light" | "dark",
    addMode: boolean,
  ): string {
    return [
      variant === "light" && "note-nav-counter",
      "note-counter-value",
      addMode && "note-counter-value--add",
    ]
      .filter(Boolean)
      .join(" ");
  },
  // The number alone is the editable value; the total stays beside it so a
  // Textbox never exposes "3 / 12" as its value. A positional caller (the
  // Image popover's page counter) asks for a spinbutton instead, so assistive
  // Tech hears a position rather than an anonymous text field.
  resolveSpinbuttonProps = function resolveSpinbuttonProps(
    valueRole: "textbox" | "spinbutton",
    total: number,
    position: number | undefined,
  ): SpinbuttonProps | undefined {
    if (valueRole !== "spinbutton") {
      return undefined;
    }

    return {
      "aria-valuemax": total,
      "aria-valuemin": 1,
      "aria-valuenow": position ?? 1,
      "aria-valuetext": `${position ?? 1} of ${total}`,
    };
  },
  resolveEditableProps = function resolveEditableProps({
    beginEdit,
    editable,
    editing,
    jumpLabel,
    spinbuttonProps,
    valueRole,
  }: EditableCounterPropsOptions) {
    if (!editable || editing) {
      return undefined;
    }

    return {
      "aria-label": jumpLabel,
      ...spinbuttonProps,
      className: "note-counter-value--editable",
      onClick: beginEdit,
      onFocus: beginEdit,
      role: valueRole,
      tabIndex: 0,
    };
  },
  renderNoteCounterContent = function renderNoteCounterContent({
    currentPosition,
    draft,
    editing,
    handleInputKeyDown,
    inputRef,
    jumpLabel,
    setDraft,
    setEditing,
  }: NoteCounterContentOptions) {
    if (!editing) {
      return currentPosition;
    }

    return (
      <input
        aria-label={jumpLabel}
        className="note-counter-input"
        data-note-counter-input="true"
        inputMode="numeric"
        onBlur={() => setEditing(false)}
        onChange={(event) => setDraft(event.target.value.replaceAll(/\D/g, ""))}
        onKeyDown={handleInputKeyDown}
        placeholder={currentPosition}
        ref={inputRef}
        value={draft}
      />
    );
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
    const {
        beginEdit,
        currentPosition,
        draft,
        editable,
        editing,
        handleInputKeyDown,
        inputRef,
        setDraft,
        setEditing,
      } = useNoteCounterEditing({ addMode, onJump, position, total }),
      showArrowControls = showArrows && total > 0,
      rootClassName = noteCounterRootClassName(variant, addMode),
      valueClassName = noteCounterValueClassName(variant, addMode),
      spinbuttonProps = resolveSpinbuttonProps(valueRole, total, position),
      editableProps = resolveEditableProps({
        beginEdit,
        editable,
        editing,
        jumpLabel,
        spinbuttonProps,
        valueRole,
      }),
      content = renderNoteCounterContent({
        currentPosition,
        draft,
        editing,
        handleInputKeyDown,
        inputRef,
        jumpLabel,
        setDraft,
        setEditing,
      });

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
            <svg aria-hidden="true" height="16" viewBox="0 0 24 24" width="16">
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
            <svg aria-hidden="true" height="16" viewBox="0 0 24 24" width="16">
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
  };

export default NoteCounter;
