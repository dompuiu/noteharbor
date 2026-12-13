import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { getNoteSiblings } from "../lib/api";
import {
  findShowcasePreviewIndex,
  getSiblingPreviewItems,
} from "../lib/showcasePreview";
import { useShowcaseSiblingTrayKeyboard } from "../lib/useShowcaseSiblingTrayKeyboard";
import { ModalBackdrop } from "./ModalBackdrop";
import { ImagePopover } from "./Slideshow";
import { ShowcaseSiblingTrayBody } from "./ShowcaseSiblingTrayBody";
import {
  collectionName,
  noteLabel,
} from "./ShowcaseTrayNoteCard";
import type { Collection, Note, ShowcaseNode } from "../types/domain";

type SiblingPreviewItem = ReturnType<typeof getSiblingPreviewItems>[number];

interface ShowcaseSiblingTrayProps {
  collections: Collection[];
  inShowcaseNoteIds?: number[];
  node: ShowcaseNode;
  onBrowseAll?: (node: ShowcaseNode) => void;
  onClose: () => void;
  onOpenCurrentImage?: (node: ShowcaseNode) => void;
  onReplace?: (note: Note) => Promise<void> | void;
  previewOpen?: boolean;
}

interface TraySubtitleArgs {
  alreadyHere: number;
  available: Note[];
  error: string;
  loading: boolean;
  siblings: Note[];
}

function traySubtitle({
  alreadyHere,
  available,
  error,
  loading,
  siblings,
}: TraySubtitleArgs) {
  if (loading) {
    return "Loading siblings…";
  }

  if (error) {
    return "Could not load the siblings.";
  }

  return [
    `${siblings.length} ${siblings.length === 1 ? "sibling" : "siblings"}`,
    `${available.length} available`,
    alreadyHere ? `${alreadyHere} already in this showcase` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

// The Compare tray: a bottom sheet with the current Note pinned on the left
// and its siblings in a filmstrip. It fetches its own fresh list when it opens
// (the tree's count can be stale), marks siblings already presented by another
// Note card in this Showcase, and replaces the pinned Note in place through the
// Showcase screen. A pinned Note and a sibling share one card anatomy; only the
// pinned state and the select action differ. Sibling photos open the shared
// Image popover over the sibling set; the current Note's photo keeps the
// Showcase preview.
function ShowcaseSiblingTray({
  collections,
  inShowcaseNoteIds,
  node,
  onBrowseAll,
  onClose,
  onOpenCurrentImage,
  onReplace,
  previewOpen = false,
}: ShowcaseSiblingTrayProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLElement | null>(null);
  const previewReturnRef = useRef<HTMLElement | null>(null);
  const replaceButtonRef = useRef<HTMLButtonElement | null>(null);
  const [siblings, setSiblings] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const [replacing, setReplacing] = useState(false);
  const note = node?.note ?? null;
  const noteId = note?.id ?? null;
  const previewItems = useMemo(
    (): SiblingPreviewItem[] => getSiblingPreviewItems(siblings),
    [siblings],
  );
  const previewItem =
    previewIndex == null ? null : (previewItems[previewIndex] ?? null);

  useShowcaseSiblingTrayKeyboard({
    loading,
    onClose,
    panelRef,
    previewIndex,
    previewOpen,
    siblings,
  });

  useEffect(() => {
    let active = true;

    if (noteId == null) {
      setSiblings([]);
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    setError("");
    setSelectedId(null);

    getNoteSiblings(noteId)
      .then((list) => {
        if (active) {
          setSiblings(list);
          setLoading(false);
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setSiblings([]);
          setError(
            (loadError instanceof Error ? loadError.message : "") ||
              "Could not load the siblings.",
          );
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [attempt, noteId]);

  function selectSibling(
    sibling: Note,
    event: ReactMouseEvent<HTMLButtonElement>,
  ) {
    setSelectedId(sibling.id);

    // A keyboard or screen-reader activation (detail 0) hands focus to the
    // now-enabled Replace note, so the two-step swap needs no Tab walk. A
    // pointer click keeps focus where the pointer left it.
    if (event?.detail === 0) {
      requestAnimationFrame(() => replaceButtonRef.current?.focus());
    }
  }

  if (!note) {
    return null;
  }

  const inShowcase = new Set(inShowcaseNoteIds ?? []);
  const available = siblings.filter((sibling) => !inShowcase.has(sibling.id));
  const alreadyHere = siblings.length - available.length;
  const selected = siblings.find((sibling) => sibling.id === selectedId) ?? null;
  const subtitle = traySubtitle({
    alreadyHere,
    available,
    error,
    loading,
    siblings,
  });

  function openPreview(
    sibling: Note,
    kind: "front" | "back",
    trigger: HTMLElement | null,
  ) {
    const index = findShowcasePreviewIndex(previewItems, sibling.id, kind);

    if (index < 0) {
      return;
    }

    previewReturnRef.current = trigger ?? null;
    setPreviewIndex(index);
  }

  function closePreview() {
    setPreviewIndex(null);
    requestAnimationFrame(() => previewReturnRef.current?.focus?.());
  }

  function stepPreview(offset: number) {
    setPreviewIndex((current) =>
      current == null
        ? current
        : (current + offset + previewItems.length) % previewItems.length,
    );
  }

  function jumpPreview(position: number) {
    if (previewItems[position - 1]) {
      setPreviewIndex(position - 1);
    }
  }

  function selectPreviewSide(kind: string) {
    if (!previewItem) {
      return;
    }

    const index = previewItems.findIndex(
      (item) => item.nodeId === previewItem.nodeId && item.kind === kind,
    );

    if (index >= 0) {
      setPreviewIndex(index);
    }
  }

  async function commitReplace() {
    if (!selected || replacing) {
      return;
    }

    setReplacing(true);

    try {
      await onReplace?.(selected);
    } finally {
      setReplacing(false);
    }
  }

  return (
    <ModalBackdrop
      ariaLabelledBy={titleId}
      backdropClassName="showcase-tray-backdrop"
      onClose={onClose}
      panelAs="section"
      panelClassName="showcase-tray"
      panelRef={panelRef}
    >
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
          <svg
            aria-hidden="true"
            focusable="false"
            height="16"
            viewBox="0 0 24 24"
            width="16"
          >
            <path
              d="m6 6 12 12M18 6 6 18"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="2"
            />
          </svg>
        </button>
      </header>

      <ShowcaseSiblingTrayBody
        collections={collections}
        error={error}
        inShowcase={inShowcase}
        loading={loading}
        note={note}
        selectedId={selectedId}
        siblings={siblings}
        onOpenCurrentImage={() => onOpenCurrentImage?.(node)}
        onOpenSiblingPhoto={(sibling, trigger, image) =>
          openPreview(sibling, image?.type === "back" ? "back" : "front", trigger)
        }
        onRetry={() => setAttempt((current) => current + 1)}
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
        <div className="showcase-tray-actions">
          <button className="button" onClick={onClose} type="button">
            Cancel
          </button>
          <button
            className="button button-primary"
            disabled={!selected || replacing}
            onClick={commitReplace}
            ref={replaceButtonRef}
            type="button"
          >
            {replacing ? "Replacing…" : "Replace note"}
          </button>
        </div>
      </footer>

      {previewItem ? (
        <ImagePopover
          alt={previewItem.alt}
          availableSides={previewItems
            .filter((item) => item.nodeId === previewItem.nodeId)
            .map((item) => item.kind)}
          canGoNext={previewItems.length > 1}
          canGoPrevious={previewItems.length > 1}
          collectionName={collectionName(
            collections,
            previewItem.note?.collection_id,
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
      ) : null}
    </ModalBackdrop>
  );
}

export { ShowcaseSiblingTray };
