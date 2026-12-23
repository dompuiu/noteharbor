import { useEffect, useRef, useState } from "react";

interface NoteCounterEditingOptions {
  readonly addMode: boolean;
  readonly onJump?: (position: number | undefined) => void;
  readonly position?: number;
  readonly total: number;
}

interface NoteCounterEditing {
  readonly beginEdit: () => void;
  readonly currentPosition: string;
  readonly draft: string;
  readonly editable: boolean;
  readonly editing: boolean;
  readonly handleInputKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly inputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly setDraft: (draft: string) => void;
  readonly setEditing: (isEditing: boolean) => void;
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
    isAddMode: boolean,
    position: number | undefined,
  ): string {
    if (isAddMode) {
      return "?";
    }
    if (position === undefined) {
      return "-";
    }
    return String(position);
  },
  stopCaretArrowPropagation = function stopCaretArrowPropagation(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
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
      inputReference = useRef<HTMLInputElement>(null),
      isEditable = typeof onJump === "function" && total > 0,
      beginEdit = function beginEdit(): void {
        if (!isEditable || editing) {
          return;
        }

        setDraft("");
        setEditing(true);
      },
      commitJump = function commitJump(): void {
        const draftValue = draft.trim(),
          parsedValue = Math.trunc(Number(draftValue));
        setEditing(false);

        if (!draftValue || !Number.isFinite(parsedValue)) {
          return;
        }

        onJump?.(clampPosition(parsedValue, total));
      },
      handleInputKeyDown = function handleInputKeyDown(
        event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
      ): void {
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

      inputReference.current?.focus();
    }, [editing]);

    return {
      beginEdit,
      currentPosition: formatCurrentPosition(addMode, position),
      draft,
      editable: isEditable,
      editing,
      handleInputKeyDown,
      inputRef: inputReference,
      setDraft,
      setEditing,
    };
  },
  noteCounterEditingModule = { useNoteCounterEditing };

export default noteCounterEditingModule;
