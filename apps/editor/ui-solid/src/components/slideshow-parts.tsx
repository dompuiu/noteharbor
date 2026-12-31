/* oxlint-disable eslint/arrow-body-style, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-duplicate-imports, eslint/no-ternary, eslint/sort-imports, import/no-named-export, typescript/no-unnecessary-condition, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn/consistent-function-scoping -- Slideshow parts render the topbar, plate strip, metadata, turns, preview, and frame for one room. */
import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
import type {
  PreviewItem,
  PreviewSequenceItem,
} from "../lib/slideshow-preview";
import type { SlideshowActions } from "../lib/slideshow-display";
import type {
  SlideshowFoundation,
  SlideshowPacedMoves,
} from "../lib/use-slideshow-foundation";
import ImagePopover from "./image-popover";
import NoteCounter from "./note-counter";
import ScrapedDetailsPanel from "./scraped-details-panel";
import SlidePlate from "./slide-plate";
import noteLabelsModule from "../lib/note-labels";
import slideshowPreviewModule from "../lib/slideshow-preview";
import tableColumnsModule from "../lib/table-columns";
import tableFiltersModule from "../lib/table-filters";

type SlideshowTopbarProperties = Readonly<{
  collectionName: string;
  currentIndex: number;
  filterConditions: readonly DomainTypes.FilterCondition[];
  note: DomainTypes.Note;
  noteCollectionName: string;
  notesLength: number;
  onAdd?: (noteId: number) => void;
  onClose: () => void;
  onCopy: () => void;
  onEdit?: (noteId: number) => void;
  onJump?: (position: number) => void;
  perNoteCollection: boolean;
  progressPercent: number;
  readOnly: boolean;
  walkingCopy: string;
}>;

interface SlideImagesProperties {
  readonly failedSources: Readonly<Set<string>>;
  readonly holdFull: boolean;
  readonly items: readonly PreviewItem[];
  readonly noteId: number;
  readonly onFail: (source: string) => void;
  readonly onOpen: (kind: string, trigger: LockedHTMLButtonElement) => void;
  readonly onPreload: (item: PreviewItem) => void;
  readonly readOnly: boolean;
}

interface SlideshowPreviewProperties {
  readonly cancelPreviewMove: () => void;
  readonly collectionName: string;
  readonly counterPosition: number;
  readonly counterTotal: number;
  readonly note: DomainTypes.Note;
  readonly onClose: () => void;
  readonly onEdit?: () => void;
  readonly onJumpPreview?: (position: number) => void;
  readonly onMovePreview?: (offset: number) => void;
  readonly onPreviewEnd?: () => boolean | undefined;
  readonly onPreviewStart?: () => boolean | undefined;
  readonly previewItem: PreviewSequenceItem | undefined;
  readonly previewItems: readonly PreviewItem[];
  readonly previewKind: string | undefined;
  readonly readOnly: boolean;
  readonly requestPreviewMove: (move: () => void) => void;
}

interface SlideshowTurnProperties {
  readonly direction: "previous" | "next";
  readonly edgeCopy: string;
  readonly note: DomainTypes.Note | undefined;
  readonly onTurn: () => void;
}

interface SlideshowLayoutProperties {
  readonly failedSources: Readonly<Set<string>>;
  readonly holdFull: boolean;
  readonly items: readonly PreviewItem[];
  readonly note: DomainTypes.Note;
  readonly onFail: (source: string) => void;
  readonly onOpen: (kind: string, trigger: LockedHTMLButtonElement) => void;
  readonly onPreload: (item: PreviewItem) => void;
  readonly readOnly: boolean;
}

const { getNoteDisplayLabel, getNoteTitle, getNeighbourLabel } =
    noteLabelsModule,
  { filterFieldLabel } = tableFiltersModule,
  { gradeTier } = tableColumnsModule,
  { fileNameFromPath } = slideshowPreviewModule,
  NoteValueSolid = function NoteValueSolid(propertiesSolid: {
    readonly value: string | number | undefined;
  }): JSX.Element {
    const textSolid = (): string => String(propertiesSolid.value ?? "").trim();
    return (
      <Show
        when={textSolid().length > 0}
        fallback={<span class="muted">-</span>}
      >
        {textSolid()}
      </Show>
    );
  },
  SlideDetailFieldSolid = function SlideDetailFieldSolid(propertiesSolid: {
    readonly label: string;
    readonly value: string | number | undefined;
  }): JSX.Element {
    return (
      <p>
        <strong>{propertiesSolid.label}:</strong>{" "}
        <NoteValueSolid value={propertiesSolid.value} />
      </p>
    );
  },
  SlideGradeFieldSolid = function SlideGradeFieldSolid(propertiesSolid: {
    readonly grade: string | undefined;
  }): JSX.Element {
    return (
      <p>
        <strong>Grade:</strong>{" "}
        <Show
          when={
            propertiesSolid.grade !== undefined &&
            propertiesSolid.grade.length > 0
          }
          fallback={<span class="muted">-</span>}
        >
          <span
            class={[
              "slide-grade",
              `slide-grade--${gradeTier(propertiesSolid.grade ?? "")}`,
            ]}
          >
            {propertiesSolid.grade}
          </span>
        </Show>
      </p>
    );
  },
  SlideMetaSolid = function SlideMetaSolid(propertiesSolid: {
    readonly note: DomainTypes.Note;
  }): JSX.Element {
    return (
      <div class="slide-meta">
        <div>
          <Show when={Boolean(propertiesSolid.note.grading_company)}>
            <p class="eyebrow">{propertiesSolid.note.grading_company}</p>
          </Show>
          <h1>{getNoteTitle(propertiesSolid.note)}</h1>
          <p class="slide-issue">
            <NoteValueSolid value={propertiesSolid.note.issue_date} />
          </p>
        </div>
        <div class="detail-grid">
          <SlideDetailFieldSolid
            label="Catalog"
            value={propertiesSolid.note.catalog_number}
          />
          <SlideGradeFieldSolid grade={propertiesSolid.note.grade} />
          <SlideDetailFieldSolid
            label="Serial"
            value={propertiesSolid.note.serial}
          />
          <SlideDetailFieldSolid
            label="Watermark"
            value={propertiesSolid.note.watermark}
          />
        </div>
        <ScrapedDetailsPanel note={propertiesSolid.note} />
        <Show when={Boolean((propertiesSolid.note.notes ?? "").trim())}>
          <p class="slide-notes">{propertiesSolid.note.notes}</p>
        </Show>
        <div class="tag-list">
          <For each={propertiesSolid.note.tags}>
            {(tagSolid) => <span class="tag">{tagSolid.name}</span>}
          </For>
        </div>
      </div>
    );
  },
  SlideThumbButtonSolid = function SlideThumbButtonSolid(propertiesSolid: {
    readonly failedSources: Readonly<Set<string>>;
    readonly holdFull: boolean;
    readonly item: PreviewItem;
    readonly noteId: number;
    readonly onFail: (source: string) => void;
    readonly onOpen: (kind: string, trigger: LockedHTMLButtonElement) => void;
    readonly onPreload: (item: PreviewItem) => void;
  }): JSX.Element {
    const fileNameSolid = (): string =>
        fileNameFromPath(propertiesSolid.item.thumb) || "Image file",
      isFailedSolid = (): boolean => {
        const thumbSolid = propertiesSolid.item.thumb;
        return (
          thumbSolid !== undefined &&
          propertiesSolid.failedSources.has(thumbSolid)
        );
      },
      failHandlerSolid = function failHandlerSolid(): void {
        if (propertiesSolid.item.thumb !== undefined) {
          propertiesSolid.onFail(propertiesSolid.item.thumb);
        }
      };
    return (
      <button
        aria-label={
          isFailedSolid()
            ? `${propertiesSolid.item.label} image unavailable: ${fileNameSolid()}`
            : `Enlarge ${propertiesSolid.item.label.toLowerCase()} image`
        }
        class="slide-thumb-btn"
        disabled={isFailedSolid()}
        onClick={(eventSolid): void => {
          if (isFailedSolid()) {
            return;
          }
          propertiesSolid.onOpen(
            propertiesSolid.item.kind,
            eventSolid.currentTarget,
          );
        }}
        onFocus={(): void => {
          propertiesSolid.onPreload(propertiesSolid.item);
        }}
        onMouseEnter={(): void => {
          propertiesSolid.onPreload(propertiesSolid.item);
        }}
        title={isFailedSolid() ? "Image unavailable" : "Click to enlarge"}
        type="button"
      >
        <Show
          when={
            propertiesSolid.item.thumb !== undefined &&
            propertiesSolid.item.thumb !== ""
          }
          fallback={
            <div class="slide-thumb-placeholder">No scraped image yet</div>
          }
        >
          <SlidePlate
            alt={propertiesSolid.item.alt}
            failed={isFailedSolid()}
            fileName={fileNameSolid()}
            holdFull={propertiesSolid.holdFull}
            noteId={propertiesSolid.noteId}
            onError={failHandlerSolid}
            src={propertiesSolid.item.slide}
            thumb={propertiesSolid.item.thumb}
          />
        </Show>
        <span class="slide-thumb-label">{propertiesSolid.item.label}</span>
      </button>
    );
  },
  SlideImagesSolid = function SlideImagesSolid(
    propertiesSolid: SlideImagesProperties,
  ): JSX.Element {
    const hasImagesSolid = (): boolean => {
      return propertiesSolid.items.some(
        (itemSolid) => itemSolid.thumb !== undefined && itemSolid.thumb !== "",
      );
    };
    return (
      <div class="slide-images">
        <Show
          when={hasImagesSolid()}
          fallback={
            <div class="slide-empty-state">
              <p class="eyebrow">No images</p>
              <p>
                {propertiesSolid.readOnly
                  ? "This note has no images."
                  : "No images yet. Press E to edit this note and add the front and back."}
              </p>
            </div>
          }
        >
          {/* Key plates by side so the button and plate shell stay mounted
              while the note changes; the plate keys image state by note. */}
          <For
            each={propertiesSolid.items}
            keyed={(itemSolid) => itemSolid.kind}
          >
            {(itemSolid) => {
              return (
                <SlideThumbButtonSolid
                  failedSources={propertiesSolid.failedSources}
                  holdFull={propertiesSolid.holdFull}
                  item={itemSolid()}
                  noteId={propertiesSolid.noteId}
                  onFail={propertiesSolid.onFail}
                  onOpen={propertiesSolid.onOpen}
                  onPreload={propertiesSolid.onPreload}
                />
              );
            }}
          </For>
        </Show>
      </div>
    );
  },
  SlideshowTurnSolid = function SlideshowTurnSolid(
    propertiesSolid: SlideshowTurnProperties,
  ): JSX.Element {
    const isNextSolid = (): boolean => propertiesSolid.direction === "next",
      directionLabelSolid = (): string => (isNextSolid() ? "Next" : "Previous"),
      nameSolid = (): string => {
        return propertiesSolid.note
          ? getNeighbourLabel(propertiesSolid.note)
          : propertiesSolid.edgeCopy;
      };
    return (
      <button
        aria-label={`${directionLabelSolid()} note: ${nameSolid()}`}
        class={`button slideshow-turn slideshow-turn--${propertiesSolid.direction}`}
        disabled={!propertiesSolid.note}
        onClick={(): void => {
          propertiesSolid.onTurn();
        }}
        title={`${directionLabelSolid()} note (${isNextSolid() ? "→" : "←"})`}
        type="button"
      >
        <Show when={!isNextSolid()}>
          <span aria-hidden="true" class="slideshow-turn-arrow">
            &larr;
          </span>
        </Show>
        <span class="slideshow-turn-text">
          <span class="slideshow-turn-direction">{directionLabelSolid()}</span>
          <span class="slideshow-turn-name">{nameSolid()}</span>
        </span>
        <Show when={isNextSolid()}>
          <span aria-hidden="true" class="slideshow-turn-arrow">
            &rarr;
          </span>
        </Show>
      </button>
    );
  },
  SlideshowFootSolid = function SlideshowFootSolid(propertiesSolid: {
    readonly nextNote: DomainTypes.Note | undefined;
    readonly onTurnNext: () => void;
    readonly onTurnPrevious: () => void;
    readonly previousNote: DomainTypes.Note | undefined;
  }): JSX.Element {
    return (
      <footer class="slideshow-foot">
        <SlideshowTurnSolid
          direction="previous"
          edgeCopy="Start of set"
          note={propertiesSolid.previousNote}
          onTurn={propertiesSolid.onTurnPrevious}
        />
        <SlideshowTurnSolid
          direction="next"
          edgeCopy="End of set"
          note={propertiesSolid.nextNote}
          onTurn={propertiesSolid.onTurnNext}
        />
      </footer>
    );
  },
  SlideshowLayoutSolid = function SlideshowLayoutSolid(
    propertiesSolid: SlideshowLayoutProperties,
  ): JSX.Element {
    return (
      <div class="slideshow-layout">
        <div class="slide-card">
          <SlideImagesSolid
            failedSources={propertiesSolid.failedSources}
            holdFull={propertiesSolid.holdFull}
            items={propertiesSolid.items}
            noteId={propertiesSolid.note.id}
            onFail={propertiesSolid.onFail}
            onOpen={propertiesSolid.onOpen}
            onPreload={propertiesSolid.onPreload}
            readOnly={propertiesSolid.readOnly}
          />
          <SlideMetaSolid note={propertiesSolid.note} />
        </div>
      </div>
    );
  },
  SlideshowProgressRailSolid =
    function SlideshowProgressRailSolid(propertiesSolid: {
      readonly progressPercent: number;
    }): JSX.Element {
      return (
        <span aria-hidden="true" class="slideshow-progress-rail">
          <span
            class="slideshow-progress-fill"
            style={{ width: `${propertiesSolid.progressPercent}%` }}
          />
        </span>
      );
    },
  SlideshowFilterChipSolid =
    function SlideshowFilterChipSolid(propertiesSolid: {
      readonly condition: DomainTypes.FilterCondition;
    }): JSX.Element {
      const fieldLabelSolid = (): string =>
          filterFieldLabel(propertiesSolid.condition.field),
        textSolid = (): string =>
          propertiesSolid.condition.negated ? "not " : "";
      return (
        <span
          class={[
            "table-filter-chip slideshow-filter-chip",
            { "table-filter-chip--negated": propertiesSolid.condition.negated },
          ]}
          title={`Filter ${fieldLabelSolid()} ${textSolid()}${propertiesSolid.condition.value}`}
        >
          {fieldLabelSolid()} {textSolid()}
          {propertiesSolid.condition.value}
        </span>
      );
    },
  SlideshowTopbarSolid = function SlideshowTopbarSolid(
    propertiesSolid: SlideshowTopbarProperties,
  ): JSX.Element {
    const contentSolid = (): string => {
      return propertiesSolid.perNoteCollection
        ? propertiesSolid.noteCollectionName
        : propertiesSolid.collectionName;
    };
    return (
      <header class="slideshow-topbar">
        <div class="slideshow-heading">
          <p class="eyebrow">{propertiesSolid.walkingCopy}</p>
          <div class="slideshow-set">
            <p class="slideshow-collection-name">{contentSolid()}</p>
            <For each={propertiesSolid.filterConditions}>
              {(conditionSolid) => (
                <SlideshowFilterChipSolid condition={conditionSolid} />
              )}
            </For>
          </div>
        </div>
        <div class="slideshow-topbar-actions">
          <div class="slideshow-progress">
            <NoteCounter
              jumpLabel="Note position"
              onJump={(positionSolid): void => {
                if (positionSolid !== undefined) {
                  propertiesSolid.onJump?.(positionSolid);
                }
              }}
              position={propertiesSolid.currentIndex + 1}
              separator=" of "
              showArrows={false}
              total={propertiesSolid.notesLength}
              variant="dark"
            />
            <SlideshowProgressRailSolid
              progressPercent={propertiesSolid.progressPercent}
            />
          </div>
          <button
            aria-label="Copy fields"
            class="button"
            onClick={(): void => {
              propertiesSolid.onCopy();
            }}
            title="Copy fields"
            type="button"
          >
            Copy fields
          </button>
          <Show when={!propertiesSolid.readOnly && propertiesSolid.onAdd}>
            <button
              aria-label="Add before this note"
              class="button"
              onClick={(): void => {
                propertiesSolid.onAdd?.(propertiesSolid.note.id);
              }}
              title="Add note before this one (a)"
              type="button"
            >
              Add before
            </button>
          </Show>
          <Show when={!propertiesSolid.readOnly && propertiesSolid.onEdit}>
            <button
              aria-label="Edit note"
              class="button button-primary"
              onClick={(): void => {
                propertiesSolid.onEdit?.(propertiesSolid.note.id);
              }}
              title="Edit note (e)"
              type="button"
            >
              Edit
            </button>
          </Show>
          <span aria-hidden="true" class="slideshow-topbar-divider" />
          <button
            aria-label="Close slideshow"
            class="button slideshow-close"
            data-shortcut="Esc"
            onClick={(): void => {
              propertiesSolid.onClose();
            }}
            title="Close slideshow"
            type="button"
          >
            Close
          </button>
        </div>
      </header>
    );
  },
  SlideshowPreviewSolid = function SlideshowPreviewSolid(
    propertiesSolid: SlideshowPreviewProperties,
  ): JSX.Element {
    const availableSidesSolid = (): readonly string[] => {
        return propertiesSolid.previewItems
          .filter(
            (itemSolid) => itemSolid.src !== undefined && itemSolid.src !== "",
          )
          .map((itemSolid) => itemSolid.kind);
      },
      sideOffsetSolid = function sideOffsetSolid(kindSolid: string): number {
        if (kindSolid === "back") {
          return 1;
        }
        return -1;
      },
      requestMoveSolid = function requestMoveSolid(offsetSolid: number): void {
        propertiesSolid.requestPreviewMove((): void => {
          propertiesSolid.onMovePreview?.(offsetSolid);
        });
      };
    return (
      <Show when={propertiesSolid.previewItem}>
        {(itemSolid) => {
          return (
            <ImagePopover
              alt={itemSolid().alt}
              availableSides={availableSidesSolid()}
              canGoNext={propertiesSolid.counterTotal > 1}
              canGoPrevious={propertiesSolid.counterTotal > 1}
              collectionName={propertiesSolid.collectionName}
              counterPosition={propertiesSolid.counterPosition}
              counterTotal={propertiesSolid.counterTotal}
              noteKey={propertiesSolid.note.id}
              noteLabel={getNoteDisplayLabel(propertiesSolid.note)}
              onClose={propertiesSolid.onClose}
              onEdit={
                propertiesSolid.readOnly || !propertiesSolid.onEdit
                  ? undefined
                  : (): void => {
                      propertiesSolid.onClose();
                      propertiesSolid.onEdit?.();
                    }
              }
              onJump={(positionSolid): void => {
                propertiesSolid.cancelPreviewMove();
                propertiesSolid.onJumpPreview?.(positionSolid);
              }}
              onNext={(): void => {
                requestMoveSolid(1);
              }}
              onPreviewEnd={(): boolean | undefined => {
                propertiesSolid.cancelPreviewMove();
                return propertiesSolid.onPreviewEnd?.();
              }}
              onPreviewStart={(): boolean | undefined => {
                propertiesSolid.cancelPreviewMove();
                return propertiesSolid.onPreviewStart?.();
              }}
              onPrevious={(): void => {
                requestMoveSolid(-1);
              }}
              onSelectSide={(kindSolid): void => {
                requestMoveSolid(sideOffsetSolid(kindSolid));
              }}
              placeholderText={`No scraped ${(itemSolid().label ?? "").toLowerCase()} image exists for this note yet.`}
              side={propertiesSolid.previewKind}
              src={itemSolid().src}
              thumb={itemSolid().thumb}
            />
          );
        }}
      </Show>
    );
  },
  SlideshowPreviewSlot = function SlideshowPreviewSlot(propertiesSolid: {
    readonly model: SlideshowModel;
  }): JSX.Element {
    return (
      <SlideshowPreviewSolid
        cancelPreviewMove={propertiesSolid.model.paced.cancelPreviewMove}
        collectionName={propertiesSolid.model.navigation.noteCollectionName}
        counterPosition={
          propertiesSolid.model.previewData.displayState.previewSequenceIndex
        }
        counterTotal={propertiesSolid.model.previewData.total}
        note={propertiesSolid.model.navigation.note}
        onClose={propertiesSolid.model.actions.leavePreview}
        onEdit={
          propertiesSolid.model.properties.onEdit
            ? (): void => {
                const noteIdSolid = propertiesSolid.model.navigation.note.id;
                propertiesSolid.model.properties.onEdit?.(noteIdSolid);
              }
            : undefined
        }
        onJumpPreview={propertiesSolid.model.properties.onJumpPreview}
        onMovePreview={propertiesSolid.model.properties.onMovePreview}
        onPreviewEnd={propertiesSolid.model.properties.onPreviewEnd}
        onPreviewStart={propertiesSolid.model.properties.onPreviewStart}
        previewItem={propertiesSolid.model.previewData.item}
        previewItems={propertiesSolid.model.previewData.items}
        previewKind={propertiesSolid.model.properties.previewKind}
        readOnly={propertiesSolid.model.properties.readOnly ?? false}
        requestPreviewMove={propertiesSolid.model.paced.requestPreviewMove}
      />
    );
  },
  SlideshowPanelSolid = function SlideshowPanelSolid(propertiesSolid: {
    readonly model: SlideshowModel;
  }): JSX.Element {
    const modelSolid = (): SlideshowModel => propertiesSolid.model;
    return (
      <div
        class="slideshow-panel"
        inert={modelSolid().previewData.item ? true : undefined}
      >
        <SlideshowTopbarSolid
          collectionName={modelSolid().properties.collectionName ?? "Notes"}
          currentIndex={modelSolid().properties.currentIndex}
          filterConditions={modelSolid().properties.filterConditions ?? []}
          note={modelSolid().navigation.note}
          noteCollectionName={modelSolid().navigation.noteCollectionName}
          notesLength={modelSolid().properties.notes.length}
          onAdd={modelSolid().properties.onAdd}
          onClose={modelSolid().properties.onClose}
          onCopy={(): void => {
            void modelSolid().actions.handleCopyNoteDetails();
          }}
          onEdit={modelSolid().properties.onEdit}
          onJump={(positionSolid): void => {
            modelSolid().paced.cancelRoomMove();
            modelSolid().properties.onJump?.(positionSolid);
          }}
          perNoteCollection={modelSolid().properties.perNoteCollection ?? false}
          progressPercent={modelSolid().display.progressPercent}
          readOnly={modelSolid().properties.readOnly ?? false}
          walkingCopy={modelSolid().display.walkingCopy}
        />
        <SlideshowLayoutSolid
          failedSources={modelSolid().foundation.failedPlateSources}
          holdFull={
            modelSolid().paced.walking || Boolean(modelSolid().previewData.item)
          }
          items={modelSolid().previewData.items}
          note={modelSolid().navigation.note}
          onFail={modelSolid().foundation.markPlateFailed}
          onOpen={(kindSolid, triggerSolid): void => {
            modelSolid().foundation.previewTriggerRef.current = triggerSolid;
            modelSolid().paced.cancelRoomMove();
            modelSolid().properties.onOpenPreview?.(
              modelSolid().navigation.note.id,
              kindSolid,
            );
          }}
          onPreload={modelSolid().actions.preloadPreviewItem}
          readOnly={
            (modelSolid().properties.readOnly ?? false) ||
            !modelSolid().properties.onEdit
          }
        />
        <SlideshowFootSolid
          nextNote={modelSolid().navigation.nextNote}
          onTurnNext={(): void => {
            modelSolid().actions.moveSlideshow(1);
          }}
          onTurnPrevious={(): void => {
            modelSolid().actions.moveSlideshow(-1);
          }}
          previousNote={modelSolid().navigation.previousNote}
        />
      </div>
    );
  };

interface SlideshowModel {
  readonly actions: SlideshowActions;
  readonly display: {
    readonly announcement: string;
    readonly progressPercent: number;
    readonly title: string;
    readonly walkingCopy: string;
  };
  readonly foundation: SlideshowFoundation;
  readonly navigation: {
    readonly nextNote: DomainTypes.Note | undefined;
    readonly note: DomainTypes.Note;
    readonly noteCollectionName: string;
    readonly previousNote: DomainTypes.Note | undefined;
  };
  readonly paced: SlideshowPacedMoves;
  readonly previewData: {
    readonly displayState: {
      readonly previewSequenceIndex: number;
      readonly resolvedAriaModal: "true" | undefined;
    };
    readonly index: number;
    readonly item: PreviewSequenceItem | undefined;
    readonly items: readonly PreviewItem[];
    readonly sequence: readonly PreviewSequenceItem[];
    readonly total: number;
  };
  readonly properties: SlideshowProperties;
}

interface SlideshowProperties {
  readonly collectionName?: string;
  readonly collectionNames?: Readonly<Record<number, string>>;
  readonly currentIndex: number;
  readonly filterConditions?: readonly DomainTypes.FilterCondition[];
  readonly keyboardDisabled?: boolean;
  readonly notes: readonly DomainTypes.Note[];
  readonly onAdd?: (noteId: number) => void;
  readonly onChangeIndex: (
    updater: number | ((current: number) => number),
  ) => void;
  readonly onClose: () => void;
  readonly onClosePreview?: (noteId: number) => void;
  readonly onCopy?: (message: string) => void;
  readonly onEdit?: (noteId: number) => void;
  readonly onJump?: (position: number) => void;
  readonly onJumpPreview?: (position: number) => void;
  readonly onMovePreview?: (offset: number) => void;
  readonly onOpenPreview?: (noteId: number, kind: string) => void;
  readonly onPreviewEnd?: () => boolean | undefined;
  readonly onPreviewStart?: () => boolean | undefined;
  readonly perNoteCollection?: boolean;
  readonly previewKind?: string;
  readonly readOnly?: boolean;
}

export type { SlideshowModel, SlideshowProperties };
export { SlideshowPreviewSlot };
export default SlideshowPanelSolid;
