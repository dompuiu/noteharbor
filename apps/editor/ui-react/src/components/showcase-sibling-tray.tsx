import {
  type MouseEvent as ReactMouseEvent,
  type RefObject,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import CloseIcon from "./close-icon";
import type DomainTypes from "../types/domain";
import ImagePopover from "./image-popover";
import ModalBackdrop from "./modal-backdrop";
import ShowcaseSiblingTrayBody from "./showcase-sibling-tray-body";
import apiModule from "../lib/api";
import showcasePreviewModule from "../lib/showcase-preview";
import showcaseTrayNoteCardModule from "./showcase-tray-note-card";
import useAsyncResource from "../lib/use-async-resource";
import useShowcaseSiblingTrayKeyboard from "../lib/use-showcase-sibling-tray-keyboard";

type SiblingPreviewItem = ReturnType<typeof getSiblingPreviewItems>[number];

interface ShowcaseSiblingTrayProperties {
  collections: DomainTypes.Collection[];
  inShowcaseNoteIds?: number[];
  node: DomainTypes.ShowcaseNode;
  onBrowseAll?: (node: DomainTypes.ShowcaseNode) => void;
  onClose: () => void;
  onOpenCurrentImage?: (node: DomainTypes.ShowcaseNode) => void;
  onReplace?: (note: DomainTypes.Note) => Promise<void> | void;
  previewOpen?: boolean;
}

interface TraySubtitleArguments {
  alreadyHere: number;
  available: DomainTypes.Note[];
  error: string;
  loading: boolean;
  siblings: DomainTypes.Note[];
}

const { collectionName, noteLabel } = showcaseTrayNoteCardModule,
  { findShowcasePreviewIndex, getSiblingPreviewItems } = showcasePreviewModule,
  { getNoteSiblings } = apiModule,
  siblingNoun = function siblingNoun(count: number): string {
    if (count === 1) {
      return "sibling";
    }

    return "siblings";
  },
  alreadyHereText = function alreadyHereText(
    alreadyHere: number,
  ): string | undefined {
    if (alreadyHere) {
      return `${alreadyHere} already in this showcase`;
    }

    return;
  },
  traySubtitle = function traySubtitle({
    alreadyHere,
    available,
    error,
    loading,
    siblings,
  }: TraySubtitleArguments) {
    if (loading) {
      return "Loading siblings…";
    }

    if (error) {
      return "Could not load the siblings.";
    }

    return [
      `${siblings.length} ${siblingNoun(siblings.length)}`,
      `${available.length} available`,
      alreadyHereText(alreadyHere),
    ]
      .filter(Boolean)
      .join(" · ");
  },
  replaceButtonLabel = function replaceButtonLabel(
    isReplacing: boolean,
  ): string {
    if (isReplacing) {
      return "Replacing…";
    }

    return "Replace note";
  },
  resolvePreviewItem = function resolvePreviewItem(
    previewItems: SiblingPreviewItem[],
    previewIndex: number | undefined,
  ): SiblingPreviewItem | undefined {
    if (previewIndex == undefined) {
      return;
    }

    return previewItems[previewIndex] ?? undefined;
  },
  ShowcaseTrayHeader = function ShowcaseTrayHeader({
    note,
    onClose,
    subtitle,
    titleId,
  }: {
    note: DomainTypes.Note;
    onClose: () => void;
    subtitle: string;
    titleId: string;
  }) {
    return (
      <header className="showcase-tray-head">
        <div>
          <p className="showcase-tray-kicker">Siblings</p>
          <h2 className="showcase-tray-title" id={titleId}>
            {noteLabel(note)}
          </h2>
          <p className="showcase-tray-sub" role="status">
            {subtitle}
          </p>
        </div>
        <button
          aria-label="Close compare tray"
          className="showcase-tray-close"
          onClick={onClose}
          type="button"
        >
          <CloseIcon />
        </button>
      </header>
    );
  },
  ShowcaseTrayActions = function ShowcaseTrayActions({
    onClose,
    onConfirm,
    replaceButtonRef,
    replacing,
    selected,
  }: {
    onClose: () => void;
    onConfirm: () => void;
    replaceButtonRef: RefObject<HTMLButtonElement | null>;
    replacing: boolean;
    selected: DomainTypes.Note | undefined;
  }) {
    return (
      <div className="showcase-tray-actions">
        <button className="button" onClick={onClose} type="button">
          Cancel
        </button>
        <button
          className="button button-primary"
          disabled={!selected || replacing}
          onClick={onConfirm}
          ref={replaceButtonRef}
          type="button"
        >
          {replaceButtonLabel(replacing)}
        </button>
      </div>
    );
  },
  // The Compare tray: a bottom sheet with the current Note pinned on the left
  // And its siblings in a filmstrip. It fetches its own fresh list when it opens
  // (the tree's count can be stale), marks siblings already presented by another
  // Note card in this Showcase, and replaces the pinned Note in place through the
  // Showcase screen. A pinned Note and a sibling share one card anatomy; only the
  // Pinned state and the select action differ. Sibling photos open the shared
  // Image popover over the sibling set; the current Note's photo keeps the
  // Showcase preview.
  ShowcaseSiblingTray = function ShowcaseSiblingTray({
    collections,
    inShowcaseNoteIds,
    node,
    onBrowseAll,
    onClose,
    onOpenCurrentImage,
    onReplace,
    previewOpen = false,
  }: ShowcaseSiblingTrayProperties) {
    const titleId = useId(),
      panelReference = useRef<HTMLElement | null>(null),
      previewReturnReference = useRef<HTMLElement | undefined>(undefined),
      replaceButtonReference = useRef<HTMLButtonElement | null>(null),
      [selectedId, setSelectedId] = useState<number | undefined>(),
      [previewIndex, setPreviewIndex] = useState<number | undefined>(),
      [replacing, setReplacing] = useState(false),
      note = node.note ?? undefined,
      noteId = note?.id ?? undefined,
      {
        data: siblings,
        loading,
        error,
        reload: reloadSiblings,
      } = useAsyncResource<DomainTypes.Note[]>(
        () => {
          if (noteId == undefined) {
            return;
          }
          return getNoteSiblings(noteId);
        },
        [noteId],
        {
          clearOnError: true,
          errorFallback: "Could not load the siblings.",
          initial: [],
          onStart: () => setSelectedId(undefined),
        },
      ),
      previewItems = useMemo(
        (): SiblingPreviewItem[] => getSiblingPreviewItems(siblings),
        [siblings],
      ),
      previewItem = resolvePreviewItem(previewItems, previewIndex),
      selectSibling = function selectSibling(
        sibling: DomainTypes.Note,
        event: ReactMouseEvent<HTMLButtonElement>,
      ) {
        setSelectedId(sibling.id);

        // A keyboard or screen-reader activation (detail 0) hands focus to the
        // Now-enabled Replace note, so the two-step swap needs no Tab walk. A
        // Pointer click keeps focus where the pointer left it.
        if (event.detail === 0) {
          requestAnimationFrame(() => replaceButtonReference.current?.focus());
        }
      };

    useShowcaseSiblingTrayKeyboard({
      loading,
      onClose,
      panelRef: panelReference,
      previewIndex,
      previewOpen,
      siblings,
    });

    if (!note) {
      return;
    }

    {
      const inShowcase = new Set(inShowcaseNoteIds),
        available = siblings.filter((sibling) => !inShowcase.has(sibling.id)),
        alreadyHere = siblings.length - available.length,
        selected =
          siblings.find((sibling) => sibling.id === selectedId) ?? undefined,
        subtitle = traySubtitle({
          alreadyHere,
          available,
          error,
          loading,
          siblings,
        }),
        openPreview = function openPreview(
          sibling: DomainTypes.Note,
          kind: "front" | "back",
          trigger: HTMLElement | undefined,
        ) {
          const index = findShowcasePreviewIndex(
            previewItems,
            sibling.id,
            kind,
          );

          if (index < 0) {
            return;
          }

          previewReturnReference.current = trigger ?? undefined;
          setPreviewIndex(index);
        },
        closePreview = function closePreview() {
          setPreviewIndex(undefined);
          requestAnimationFrame(() => previewReturnReference.current?.focus());
        },
        stepPreview = function stepPreview(offset: number) {
          setPreviewIndex((current) => {
            if (current == undefined) {
              return current;
            }
            return (
              (current + offset + previewItems.length) % previewItems.length
            );
          });
        },
        jumpPreview = function jumpPreview(position: number) {
          const previewIndex = position - 1;
          if (previewIndex >= 0 && previewIndex < previewItems.length) {
            setPreviewIndex(previewIndex);
          }
        },
        selectPreviewSide = function selectPreviewSide(kind: string) {
          if (!previewItem) {
            return;
          }

          const index = previewItems.findIndex(
            (item) => item.nodeId === previewItem.nodeId && item.kind === kind,
          );

          if (index !== -1) {
            setPreviewIndex(index);
          }
        },
        commitReplace = async function commitReplace() {
          if (!selected || replacing) {
            return;
          }

          setReplacing(true);
          const replace = onReplace ?? (() => {});

          try {
            await replace(selected);
          } finally {
            setReplacing(false);
          }
        };

      return (
        <ModalBackdrop
          ariaLabelledBy={titleId}
          backdropClassName="showcase-tray-backdrop"
          onClose={onClose}
          panelAs="section"
          panelClassName="showcase-tray"
          panelRef={panelReference}
        >
          <ShowcaseTrayHeader
            note={note}
            onClose={onClose}
            subtitle={subtitle}
            titleId={titleId}
          />

          <ShowcaseSiblingTrayBody
            collections={collections}
            error={error}
            inShowcase={inShowcase}
            loading={loading}
            note={note}
            selectedId={selectedId}
            siblings={siblings}
            onOpenCurrentImage={() => onOpenCurrentImage?.(node)}
            onOpenSiblingPhoto={(sibling, trigger, image) => {
              let value: "back" | "front";
              if (image?.type === "back") {
                value = "back";
              } else {
                value = "front";
              }
              return openPreview(sibling, value, trigger);
            }}
            onRetry={reloadSiblings}
            onSelect={selectSibling}
          />

          <footer className="showcase-tray-foot">
            <button
              className="showcase-tray-browse"
              onClick={() => onBrowseAll?.(node)}
              type="button"
            >
              Browse all notes…
            </button>
            <ShowcaseTrayActions
              onClose={onClose}
              onConfirm={commitReplace}
              replaceButtonRef={replaceButtonReference}
              replacing={replacing}
              selected={selected}
            />
          </footer>

          {previewItem && (
            <ImagePopover
              alt={previewItem.alt}
              availableSides={previewItems
                .filter((item) => item.nodeId === previewItem.nodeId)
                .map((item) => item.kind)}
              canGoNext={previewItems.length > 1}
              canGoPrevious={previewItems.length > 1}
              collectionName={collectionName(
                collections,
                previewItem.note.collection_id,
              )}
              counterPosition={(previewIndex ?? 0) + 1}
              counterTotal={previewItems.length}
              noteKey={previewItem.noteId}
              noteLabel={previewItem.noteLabel}
              onClose={closePreview}
              onJump={jumpPreview}
              onNext={() => stepPreview(1)}
              onPrevious={() => stepPreview(-1)}
              onSelectSide={selectPreviewSide}
              placeholderText=""
              side={previewItem.kind}
              src={previewItem.src}
              thumb={previewItem.thumb}
            />
          )}
        </ModalBackdrop>
      );
    }
  };

export default ShowcaseSiblingTray;
