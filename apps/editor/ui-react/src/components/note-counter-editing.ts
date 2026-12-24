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

interface CounterEditingState {
  readonly draft: string;
  readonly editing: boolean;
  readonly inputReference: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly setDraft: (draft: string) => void;
  readonly setEditing: (isEditing: boolean) => void;
}

interface CounterEditingHandlers {
  readonly beginEdit: () => void;
  readonly editable: boolean;
  readonly handleInputKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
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
  // While the number has focus the arrows move the caret instead of navigating;
  // Keep the key away from the screen-level handlers.
  handleNoteCounterInputKeyDown = function handleNoteCounterInputKeyDown(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    commitJump: () => void,
    setEditing: (isEditing: boolean) => void,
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
    stopCaretArrowPropagation(event);
  },
  useCounterEditingState =
    function useCounterEditingState(): CounterEditingState {
      const [editing, setEditing] = useState(false),
        [draft, setDraft] = useState(""),
        inputReference = useRef<LockedHTMLInputElement | null>(null);
      return { draft, editing, inputReference, setDraft, setEditing };
    },
  createCounterBeginEditHandler = function createCounterBeginEditHandler(
    isEditable: boolean,
    state: CounterEditingState,
  ): () => void {
    return function beginEdit(): void {
      if (!isEditable || state.editing) {
        return;
      }
      state.setDraft("");
      state.setEditing(true);
    };
  },
  createCounterCommitJumpHandler = function createCounterCommitJumpHandler(
    options: NoteCounterEditingOptions,
    state: CounterEditingState,
  ): () => void {
    return function commitJump(): void {
      const draftValue = state.draft.trim(),
        parsedValue = Math.trunc(Number(draftValue));
      state.setEditing(false);
      if (!draftValue || !Number.isFinite(parsedValue)) {
        return;
      }
      options.onJump?.(clampPosition(parsedValue, options.total));
    };
  },
  createCounterEditingHandlers = function createCounterEditingHandlers(
    options: NoteCounterEditingOptions,
    state: CounterEditingState,
  ): CounterEditingHandlers {
    const isEditable =
        typeof options.onJump === "function" && options.total > 0,
      beginEdit = createCounterBeginEditHandler(isEditable, state),
      commitJump = createCounterCommitJumpHandler(options, state);
    return {
      beginEdit,
      editable: isEditable,
      handleInputKeyDown: function handleInputKeyDown(
        event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
      ): void {
        handleNoteCounterInputKeyDown(event, commitJump, state.setEditing);
      },
    };
  },
  useCounterInputFocus = function useCounterInputFocus(
    isEditing: boolean,
    inputReference: LockedReferenceObject<LockedHTMLInputElement | null>,
  ): void {
    useEffect(() => {
      if (!isEditing) {
        return;
      }
      inputReference.current?.focus();
    }, [isEditing, inputReference]);
  },
  useNoteCounterEditing = function useNoteCounterEditing(
    options: NoteCounterEditingOptions,
  ): NoteCounterEditing {
    const state = useCounterEditingState(),
      handlers = createCounterEditingHandlers(options, state);
    useCounterInputFocus(state.editing, state.inputReference);
    return {
      ...handlers,
      currentPosition: formatCurrentPosition(options.addMode, options.position),
      draft: state.draft,
      editing: state.editing,
      inputRef: state.inputReference,
      setDraft: state.setDraft,
      setEditing: state.setEditing,
    };
  },
  noteCounterEditingModule = { useNoteCounterEditing };

export default noteCounterEditingModule;
