import type { JSX } from "react";
import noteCounterEditingModule from "./note-counter-editing";

interface NoteCounterProperties {
  readonly addMode?: boolean;
  readonly canGoNext?: boolean;
  readonly canGoPrevious?: boolean;
  readonly counterTitle?: string;
  readonly countNoun?: string;
  readonly jumpLabel?: string;
  readonly nextLabel?: string;
  readonly onJump?: (position: number | undefined) => void;
  readonly onNext?: () => void;
  readonly onPrevious?: () => void;
  readonly position?: number;
  readonly previousLabel?: string;
  readonly separator?: string;
  readonly showArrows?: boolean;
  readonly total?: number;
  readonly valueRole?: "textbox" | "spinbutton";
  readonly variant?: "light" | "dark";
}

interface SpinbuttonProperties {
  readonly "aria-valuemax": number;
  readonly "aria-valuemin": number;
  readonly "aria-valuenow": number;
  readonly "aria-valuetext": string;
}

interface EditableCounterPropertiesOptions {
  readonly beginEdit: () => void;
  readonly editable: boolean;
  readonly editing: boolean;
  readonly jumpLabel: string;
  readonly spinbuttonProps: SpinbuttonProperties | undefined;
  readonly valueRole: "textbox" | "spinbutton";
}

interface NoteCounterContentOptions {
  readonly currentPosition: string;
  readonly draft: string;
  readonly editing: boolean;
  readonly handleInputKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly inputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly jumpLabel: string;
  readonly setDraft: (draft: string) => void;
  readonly setEditing: (isEditing: boolean) => void;
}

const { useNoteCounterEditing } = noteCounterEditingModule,
  noteCounterRootClassName = function noteCounterRootClassName(
    variant: "light" | "dark",
    isAddMode: boolean,
  ): string {
    if (variant === "dark") {
      return "counter-pill note-counter note-counter--dark";
    }
    if (isAddMode) {
      return "note-nav-group note-counter note-counter--add";
    }
    return "note-nav-group note-counter";
  },
  noteCounterValueClassName = function noteCounterValueClassName(
    variant: "light" | "dark",
    isAddMode: boolean,
  ): string {
    return [
      variant === "light" && "note-nav-counter",
      "note-counter-value",
      isAddMode && "note-counter-value--add",
    ]
      .filter(Boolean)
      .join(" ");
  },
  // The number alone is the editable value; the total stays beside it so a
  // Textbox never exposes "3 / 12" as its value. A positional caller (the
  // Image popover's page counter) asks for a spinbutton instead, so assistive
  // Tech hears a position rather than an anonymous text field.
  resolveSpinbuttonProperties = function resolveSpinbuttonProperties(
    valueRole: "textbox" | "spinbutton",
    total: number,
    position: number | undefined,
  ): SpinbuttonProperties | undefined {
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
  resolveEditableProperties = function resolveEditableProperties({
    beginEdit,
    editable,
    editing,
    jumpLabel,
    spinbuttonProps,
    valueRole,
  }: EditableCounterPropertiesOptions):
    | {
        attributes: {
          onClick: () => void;
          onFocus: () => void;
          role: "spinbutton" | "textbox";
          tabIndex: number;
          "aria-valuemax"?: number | undefined;
          "aria-valuemin"?: number | undefined;
          "aria-valuenow"?: number | undefined;
          "aria-valuetext"?: string | undefined;
          "aria-label": string;
        };
        elementClass: string;
      }
    | undefined {
    if (!editable || editing) {
      return undefined;
    }

    return {
      attributes: {
        "aria-label": jumpLabel,
        ...spinbuttonProps,
        onClick: beginEdit,
        onFocus: beginEdit,
        role: valueRole,
        tabIndex: 0,
      },
      elementClass: "note-counter-value--editable",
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
  }: NoteCounterContentOptions): string | JSX.Element {
    if (!editing) {
      return currentPosition;
    }

    return (
      <input
        aria-label={jumpLabel}
        className="note-counter-input"
        data-note-counter-input="true"
        inputMode="numeric"
        onBlur={() => {
          setEditing(false);
        }}
        onChange={(event: LockedReactChangeEvent<LockedHTMLInputElement>) => {
          setDraft(event.target.value.replaceAll(/\D/g, ""));
        }}
        onKeyDown={handleInputKeyDown}
        placeholder={currentPosition}
        ref={(element: LockedHTMLInputElement | null): void => {
          Reflect.set(inputRef, "current", element);
        }}
        value={draft}
      />
    );
  },
  CounterArrowIcon = function CounterArrowIcon({
    pathData,
  }: {
    readonly pathData: string;
  }): JSX.Element {
    return (
      <svg aria-hidden="true" height="16" viewBox="0 0 24 24" width="16">
        <path d={pathData} fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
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
  }: NoteCounterProperties): JSX.Element {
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
      spinbuttonProperties = resolveSpinbuttonProperties(
        valueRole,
        total,
        position,
      ),
      editableProperties = resolveEditableProperties({
        beginEdit,
        editable,
        editing,
        jumpLabel,
        spinbuttonProps: spinbuttonProperties,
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
        {showArrowControls && (
          <button
            aria-label={previousLabel}
            className="icon-link note-nav-arrow"
            disabled={!canGoPrevious}
            onClick={onPrevious}
            title="Previous note (Alt+←)"
            type="button"
          >
            <CounterArrowIcon pathData="M15 6l-6 6 6 6" />
          </button>
        )}
        <span className={valueClassName} title={counterTitle}>
          {Boolean(countNoun) && (
            <span className="note-counter-label">{countNoun}</span>
          )}
          <span
            className={editableProperties?.elementClass}
            {...editableProperties?.attributes}
          >
            {content}
          </span>
          {`${separator}${total}`}
        </span>
        {showArrowControls && (
          <button
            aria-label={nextLabel}
            className="icon-link note-nav-arrow"
            disabled={!canGoNext}
            onClick={onNext}
            title="Next note (Alt+→)"
            type="button"
          >
            <CounterArrowIcon pathData="M9 6l6 6-6 6" />
          </button>
        )}
      </div>
    );
  };

export default NoteCounter;
