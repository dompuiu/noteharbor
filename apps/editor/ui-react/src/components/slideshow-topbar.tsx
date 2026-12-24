import type { ComponentProps, JSX } from "react";
import type DomainTypes from "../types/domain";
import NoteCounter from "./note-counter";
import tableFiltersModule from "../lib/table-filters";

interface SlideshowTopbarProperties {
  readonly collectionName: string;
  readonly currentIndex: number;
  readonly filterConditions: readonly DomainTypes.FilterCondition[];
  readonly note: DomainTypes.Note;
  readonly noteCollectionName: string;
  readonly notesLength: number;
  readonly onAdd?: (noteId: number) => void;
  readonly onClose: () => void;
  readonly onCopy: () => void;
  readonly onEdit?: (noteId: number) => void;
  readonly onJump?: (position: number) => void;
  readonly perNoteCollection: boolean;
  readonly progressPercent: number;
  readonly readOnly: boolean;
  readonly walkingCopy: string;
}

interface SlideshowProgressRailProperties {
  readonly progressPercent: number;
}

interface SlideshowHeadingProperties {
  readonly content: string;
  readonly filterConditions: readonly DomainTypes.FilterCondition[];
  readonly walkingCopy: string;
}

interface SlideshowFilterChipProperties {
  readonly condition: DomainTypes.FilterCondition;
}

interface SlideshowProgressProperties {
  readonly currentIndex: number;
  readonly notesLength: number;
  readonly onJump: ((position: number) => void) | undefined;
  readonly progressPercent: number;
}

interface TopbarProperties {
  readonly properties: SlideshowTopbarProperties;
}

const { filterFieldLabel } = tableFiltersModule,
  SlideshowProgressRail = function SlideshowProgressRail({
    progressPercent,
  }: SlideshowProgressRailProperties): JSX.Element {
    return (
      <span aria-hidden="true" className="slideshow-progress-rail">
        <span
          className="slideshow-progress-fill"
          style={{ width: `${progressPercent}%` }}
        />
      </span>
    );
  },
  SlideshowFilterChip = function SlideshowFilterChip({
    condition,
  }: SlideshowFilterChipProperties): JSX.Element {
    const fieldLabel = filterFieldLabel(condition.field);
    let text = "",
      resolvedClassName = "";
    if (condition.negated) {
      text = "not ";
      resolvedClassName = " table-filter-chip--negated";
    }
    return (
      <span
        className={`table-filter-chip slideshow-filter-chip${resolvedClassName}`}
        title={`Filter ${fieldLabel} ${text}${condition.value}`}
      >
        {fieldLabel} {text}
        {condition.value}
      </span>
    );
  },
  SlideshowHeading = function SlideshowHeading(
    properties: SlideshowHeadingProperties,
  ): JSX.Element {
    return (
      <div className="slideshow-heading">
        <p className="eyebrow">{properties.walkingCopy}</p>
        <div className="slideshow-set">
          <p className="slideshow-collection-name">{properties.content}</p>
          {properties.filterConditions.map((condition) => {
            const returnValue = (
              <SlideshowFilterChip condition={condition} key={condition.id} />
            );
            return returnValue;
          })}
        </div>
      </div>
    );
  },
  createCounterJumpHandler = function createCounterJumpHandler(
    onJump: ((position: number) => void) | undefined,
  ): (position: number | undefined) => void {
    return (position): void => {
      if (position !== undefined) {
        onJump?.(position);
      }
    };
  },
  SlideshowProgress = function SlideshowProgress(
    properties: SlideshowProgressProperties,
  ): JSX.Element {
    return (
      <div className="slideshow-progress">
        <NoteCounter
          jumpLabel="Note position"
          onJump={createCounterJumpHandler(properties.onJump)}
          position={properties.currentIndex + 1}
          separator=" of "
          showArrows={false}
          total={properties.notesLength}
          variant="dark"
        />
        <SlideshowProgressRail progressPercent={properties.progressPercent} />
      </div>
    );
  },
  slideshowProgressProperties = function slideshowProgressProperties(
    properties: SlideshowTopbarProperties,
  ): ComponentProps<typeof SlideshowProgress> {
    return {
      currentIndex: properties.currentIndex,
      notesLength: properties.notesLength,
      onJump: properties.onJump,
      progressPercent: properties.progressPercent,
    };
  },
  CopyFieldsButton = function CopyFieldsButton({
    properties,
  }: TopbarProperties): JSX.Element {
    return (
      <button
        aria-label="Copy fields"
        className="button"
        onClick={properties.onCopy}
        title="Copy fields"
        type="button"
      >
        Copy fields
      </button>
    );
  },
  createNoteActionHandler = function createNoteActionHandler(
    action: ((noteId: number) => void) | undefined,
    noteId: number,
  ): () => void {
    return (): void => {
      action?.(noteId);
    };
  },
  AddBeforeButton = function AddBeforeButton({
    properties,
  }: TopbarProperties): JSX.Element | undefined {
    if (properties.readOnly || !properties.onAdd) {
      return undefined;
    }
    return (
      <button
        aria-label="Add before this note"
        className="button"
        onClick={createNoteActionHandler(properties.onAdd, properties.note.id)}
        title="Add note before this one (a)"
        type="button"
      >
        Add before
      </button>
    );
  },
  EditNoteButton = function EditNoteButton({
    properties,
  }: TopbarProperties): JSX.Element | undefined {
    if (properties.readOnly || !properties.onEdit) {
      return undefined;
    }
    return (
      <button
        aria-label="Edit note"
        className="button button-primary"
        onClick={createNoteActionHandler(properties.onEdit, properties.note.id)}
        title="Edit note (e)"
        type="button"
      >
        Edit
      </button>
    );
  },
  CloseSlideshowButton = function CloseSlideshowButton({
    properties,
  }: TopbarProperties): JSX.Element {
    return (
      <button
        aria-label="Close slideshow"
        className="button slideshow-close"
        data-shortcut="Esc"
        onClick={properties.onClose}
        title="Close slideshow"
        type="button"
      >
        Close
      </button>
    );
  },
  SlideshowTopbarActions = function SlideshowTopbarActions({
    properties,
  }: TopbarProperties): JSX.Element {
    return (
      <div className="slideshow-topbar-actions">
        <SlideshowProgress {...slideshowProgressProperties(properties)} />
        <CopyFieldsButton properties={properties} />
        <AddBeforeButton properties={properties} />
        <EditNoteButton properties={properties} />
        <span aria-hidden="true" className="slideshow-topbar-divider" />
        <CloseSlideshowButton properties={properties} />
      </div>
    );
  },
  slideshowTopbarContent = function slideshowTopbarContent(
    properties: SlideshowTopbarProperties,
  ): string {
    if (properties.perNoteCollection) {
      return properties.noteCollectionName;
    }
    return properties.collectionName;
  },
  SlideshowTopbar = function SlideshowTopbar(
    properties: SlideshowTopbarProperties,
  ): JSX.Element {
    return (
      <header className="slideshow-topbar">
        <SlideshowHeading
          content={slideshowTopbarContent(properties)}
          filterConditions={properties.filterConditions}
          walkingCopy={properties.walkingCopy}
        />
        <SlideshowTopbarActions properties={properties} />
      </header>
    );
  };

export default SlideshowTopbar;
