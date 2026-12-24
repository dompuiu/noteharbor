import type { JSX } from "react";
import noteCounterModelModule from "./note-counter-model";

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

type NoteCounterModel = ReturnType<
  typeof noteCounterModelModule.useNoteCounterModel
>;

interface NoteCounterArrowProperties {
  readonly direction: "next" | "previous";
  readonly model: NoteCounterModel;
}

const { useNoteCounterModel } = noteCounterModelModule,
  createCounterInputReferenceSetter =
    function createCounterInputReferenceSetter(
      reference: LockedReferenceObject<LockedHTMLInputElement | null>,
    ): (element: LockedHTMLInputElement | null) => void {
      return function setCounterInputElement(
        element: LockedHTMLInputElement | null,
      ): void {
        Reflect.set(reference, "current", element);
      };
    },
  createCounterDraftHandler = function createCounterDraftHandler(
    setDraft: (draft: string) => void,
  ): (event: LockedReactChangeEvent<LockedHTMLInputElement>) => void {
    return function handleCounterDraftChange(
      event: LockedReactChangeEvent<LockedHTMLInputElement>,
    ): void {
      setDraft(event.target.value.replaceAll(/\D/g, ""));
    };
  },
  NoteCounterInput = function NoteCounterInput(
    model: NoteCounterModel,
  ): JSX.Element {
    return (
      <input
        aria-label={model.jumpLabel ?? "Note position"}
        className="note-counter-input"
        data-note-counter-input="true"
        inputMode="numeric"
        onBlur={(): void => {
          model.setEditing(false);
        }}
        onChange={createCounterDraftHandler(model.setDraft)}
        onKeyDown={model.handleInputKeyDown}
        placeholder={model.currentPosition}
        ref={createCounterInputReferenceSetter(model.inputRef)}
        value={model.draft}
      />
    );
  },
  renderCounterContent = function renderCounterContent(
    model: NoteCounterModel,
  ): string | JSX.Element {
    if (!model.editing) {
      return model.currentPosition;
    }
    return <NoteCounterInput {...model} />;
  },
  NoteCounterValue = function NoteCounterValue(
    model: NoteCounterModel,
  ): JSX.Element {
    return (
      <span className={model.valueClassName} title={model.counterTitle}>
        {Boolean(model.countNoun) && (
          <span className="note-counter-label">{model.countNoun}</span>
        )}
        <span
          className={model.editableProperties?.elementClass}
          {...model.editableProperties?.attributes}
        >
          {renderCounterContent(model)}
        </span>
        {`${model.separator ?? " / "}${model.total ?? 0}`}
      </span>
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
  resolveArrowLabel = function resolveArrowLabel(
    properties: NoteCounterArrowProperties,
  ): string {
    if (properties.direction === "previous") {
      return properties.model.previousLabel ?? "Edit previous note";
    }
    return properties.model.nextLabel ?? "Edit next note";
  },
  resolveArrowTitle = function resolveArrowTitle(
    properties: NoteCounterArrowProperties,
  ): string {
    if (properties.direction === "previous") {
      return "Previous note (Alt+←)";
    }
    return "Next note (Alt+→)";
  },
  resolveArrowPath = function resolveArrowPath(
    properties: NoteCounterArrowProperties,
  ): string {
    if (properties.direction === "previous") {
      return "M15 6l-6 6 6 6";
    }
    return "M9 6l6 6-6 6";
  },
  isArrowDisabled = function isArrowDisabled(
    properties: NoteCounterArrowProperties,
  ): boolean {
    if (properties.direction === "previous") {
      return properties.model.canGoPrevious === false;
    }
    return properties.model.canGoNext === false;
  },
  resolveArrowAction = function resolveArrowAction(
    properties: NoteCounterArrowProperties,
  ): (() => void) | undefined {
    if (properties.direction === "previous") {
      return properties.model.onPrevious;
    }
    return properties.model.onNext;
  },
  NoteCounterArrow = function NoteCounterArrow(
    properties: NoteCounterArrowProperties,
  ): JSX.Element {
    return (
      <button
        aria-label={resolveArrowLabel(properties)}
        className="icon-link note-nav-arrow"
        disabled={isArrowDisabled(properties)}
        onClick={resolveArrowAction(properties)}
        title={resolveArrowTitle(properties)}
        type="button"
      >
        <CounterArrowIcon pathData={resolveArrowPath(properties)} />
      </button>
    );
  },
  NoteCounter = function NoteCounter(
    properties: NoteCounterProperties,
  ): JSX.Element {
    const model = useNoteCounterModel(properties);
    return (
      <div className={model.rootClassName}>
        {model.showArrowControls && (
          <NoteCounterArrow direction="previous" model={model} />
        )}
        <NoteCounterValue {...model} />
        {model.showArrowControls && (
          <NoteCounterArrow direction="next" model={model} />
        )}
      </div>
    );
  };

export default NoteCounter;
