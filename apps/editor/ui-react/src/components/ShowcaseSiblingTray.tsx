import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { getNoteSiblings } from "../lib/api";
import { firstAvailableNoteImage } from "../lib/showcaseImages";
import {
  findShowcasePreviewIndex,
  getSiblingPreviewItems,
} from "../lib/showcasePreview";
import { showcaseNoteTitleParts } from "../lib/showcaseNoteLabels";
import { ModalBackdrop } from "./ModalBackdrop";
import { ImagePopover } from "./Slideshow";
import type { Collection, Note, ShowcaseNode } from "../types/domain";

type SiblingPreviewItem = ReturnType<typeof getSiblingPreviewItems>[number];

interface NoteImage {
  path: string;
  type: string;
  variant: string;
}

interface TrayNoteCardProps {
  collections: Collection[];
  current?: boolean;
  inShowcase?: boolean;
  note: Note;
  onOpenPhoto?: (trigger: HTMLElement | null, image: NoteImage | null) => void;
  onSelect?: (note: Note, event: ReactMouseEvent<HTMLButtonElement>) => void;
  selected?: boolean;
}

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

// The Compare tray: a bottom sheet with the current Note pinned on the left
// and its siblings in a filmstrip. It fetches its own fresh list when it opens
// (the tree's count can be stale), marks siblings already presented by another
// Note card in this Showcase, and replaces the pinned Note in place through the
// Showcase screen. A pinned Note and a sibling share one card anatomy; only the
// pinned state and the select action differ. Sibling photos open the shared
// Image popover over the sibling set; the current Note's photo keeps the
// Showcase preview.
const FOCUSABLE =
  'button:not(:disabled), input:not(:disabled), [href], select, textarea, [tabindex]:not([tabindex="-1"])';
// The Compare tray's arrow walk: the pinned Note's photo and each selectable
// sibling. Disabled cards (already in this Showcase) are not stops, so the
// arrows never land on a dead control.
const TRAY_STOP = "[data-showcase-tray-stop]:not(:disabled)";

function noteLabel(note: Note | null | undefined) {
  return showcaseNoteTitleParts(note).join(" · ") || "Untitled note";
}

function text(value: unknown) {
  return String(value ?? "").trim();
}

function gradeLabel(note: Note | null | undefined) {
  const grade = text(note?.grade);
  const company = text(note?.grading_company);

  return [grade, company].filter(Boolean).join(" ") || "No grade";
}

function tagNames(note: Note | null | undefined): string[] {
  return (Array.isArray(note?.tags) ? note.tags : [])
    .map((tag) => (typeof tag === "string" ? tag : tag?.name))
    .filter((tag): tag is string => Boolean(tag));
}

function collectionName(
  collections: Collection[] | null | undefined,
  id: number | undefined,
) {
  return (
    collections?.find((collection) => collection.id === id)?.name ??
    "Collection"
  );
}

function plural(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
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
    plural(siblings.length, "sibling"),
    `${available.length} available`,
    alreadyHere ? `${alreadyHere} already in this showcase` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

// One sibling card, and the pinned current Note in the same anatomy. The
// current card has no select action; it names itself instead.
function TrayNoteCard({
  collections,
  current = false,
  inShowcase = false,
  note,
  onOpenPhoto,
  onSelect,
  selected = false,
}: TrayNoteCardProps) {
  const image: NoteImage | null = firstAvailableNoteImage(note);
  const label = noteLabel(note);
  const tags = tagNames(note);

  const body = (
    <>
      <span className="showcase-tray-collection">
        {collectionName(collections, note.collection_id)}
      </span>
      <span className="showcase-tray-serial">
        {text(note.serial) || "No serial"}
      </span>
      <span className="showcase-tray-grade">{gradeLabel(note)}</span>
      {tags.length ? (
        <span className="showcase-tray-tags">
          {tags.map((tag) => (
            <span className="showcase-tray-tag" key={tag}>
              {tag}
            </span>
          ))}
        </span>
      ) : null}
      <span className="showcase-tray-select-foot">
        <span>{note.owned ? "Owned" : "Seen"}</span>
        <span className="showcase-tray-check">
          {current
            ? "Current note"
            : inShowcase
              ? "In this showcase"
              : selected
                ? "Selected"
                : "Select"}
        </span>
      </span>
    </>
  );

  return (
    <article
      className={`showcase-tray-card${current ? " showcase-tray-card--current" : ""}${selected ? " is-selected" : ""}${inShowcase ? " is-in-showcase" : ""}`}
    >
      <button
        aria-label={
          current
            ? "View images of the current note"
            : `View images of ${label}`
        }
        className={`showcase-tray-photo${current ? " showcase-tray-current-photo" : ""}`}
        data-showcase-tray-stop={current ? "" : undefined}
        disabled={!image}
        onClick={(event) => onOpenPhoto?.(event.currentTarget, image)}
        type="button"
      >
        {image ? (
          <img alt="" draggable="false" src={image.path} />
        ) : (
          <span className="showcase-tray-no-image">No image</span>
        )}
      </button>
      {current ? (
        <div className="showcase-tray-select showcase-tray-select--current">
          {body}
        </div>
      ) : (
        <button
          aria-label={
            inShowcase
              ? `${label} is in this showcase`
              : selected
                ? `${label} selected`
                : `Select ${label}`
          }
          aria-pressed={selected}
          className="showcase-tray-select"
          data-showcase-tray-stop=""
          disabled={inShowcase}
          onClick={(event) => onSelect?.(note, event)}
          type="button"
        >
          {body}
        </button>
      )}
    </article>
  );
}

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

  useEffect(() => {
    panelRef.current?.focus({ preventScroll: true });
  }, []);

  // The tray opens with the first available sibling focused, so the arrows
  // and a quick Enter work without a Tab. A reload (Try again) lands here too:
  // its button unmounts, so focus would otherwise fall to the page behind the
  // scrim. A user already moving inside the tray keeps their place. With no
  // available sibling, or on an error, the panel takes focus and still owns
  // Esc and the Tab trap.
  useEffect(() => {
    if (loading) {
      return;
    }

    const panel = panelRef.current;

    if (!panel) {
      return;
    }

    const active = document.activeElement;
    const userInsideTray =
      active instanceof Node && panel !== active && panel.contains(active);

    if (userInsideTray) {
      return;
    }

    const first = panel.querySelector<HTMLElement>(
      `.showcase-tray-list ${TRAY_STOP}`,
    );

    if (first) {
      focusTrayStop(first);
      return;
    }

    panel.focus({ preventScroll: true });
  }, [loading, siblings]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (previewIndex != null || previewOpen) {
        // The Image popover owns Escape and its own focus while it is open.
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose?.();
        return;
      }

      if (
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.shiftKey
      ) {
        const next = event.key === "ArrowRight" || event.key === "l";
        const previous = event.key === "ArrowLeft" || event.key === "h";
        const down = event.key === "ArrowDown" || event.key === "j";
        const up = event.key === "ArrowUp" || event.key === "k";

        if (next || down) {
          event.preventDefault();
          moveTrayFocus(1);
          return;
        }

        if (previous || up) {
          event.preventDefault();
          moveTrayFocus(-1);
          return;
        }

        if (event.key === "Home") {
          event.preventDefault();
          focusTrayStopAt(0);
          return;
        }

        if (event.key === "End") {
          event.preventDefault();
          focusTrayStopAt(trayStops().length - 1);
          return;
        }
      }

      if (event.key !== "Tab" || !panelRef.current) {
        return;
      }

      const focusables = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE),
      );

      if (!focusables.length) {
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      // Focus starts on the panel itself, so Shift+Tab there must wrap to the
      // last control inside the tray, not escape behind the scrim.
      const atPanel = document.activeElement === panelRef.current;

      if (event.shiftKey && (atPanel || document.activeElement === first)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, previewIndex, previewOpen]);

  function trayStops(): HTMLElement[] {
    if (!panelRef.current) {
      return [];
    }

    return Array.from(
      panelRef.current.querySelectorAll<HTMLElement>(TRAY_STOP),
    );
  }

  function focusTrayStop(stop: HTMLElement | null) {
    if (!stop) {
      return;
    }

    stop.focus({ preventScroll: true });
    stop
      .closest(".showcase-tray-card")
      ?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }

  function focusTrayStopAt(index: number) {
    const stops = trayStops();

    if (!stops.length) {
      return;
    }

    const clamped = Math.min(Math.max(index, 0), stops.length - 1);
    focusTrayStop(stops[clamped]);
  }

  // Clamped, not wrapped, matching the Showcase canvas walk. Arrows pressed
  // in the footer jump back to the filmstrip, so the selected sibling stays
  // one key away after focus moves to Replace note.
  function moveTrayFocus(offset: number) {
    const stops = trayStops();

    if (!stops.length) {
      return;
    }

    const activeElement = document.activeElement;
    const currentIndex =
      activeElement instanceof HTMLElement ? stops.indexOf(activeElement) : -1;

    if (currentIndex < 0) {
      // Enter hands focus to Replace note; an arrow brings it back to the
      // pick instead of restarting the filmstrip. With no pick yet, the
      // walking direction still decides which end to enter from.
      const selectedStop = panelRef.current?.querySelector<HTMLElement>(
        `.showcase-tray-card.is-selected ${TRAY_STOP}`,
      );

      if (selectedStop) {
        focusTrayStop(selectedStop);
        return;
      }

      focusTrayStopAt(offset > 0 ? 0 : stops.length - 1);
      return;
    }

    focusTrayStopAt(currentIndex + offset);
  }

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
  const selected =
    siblings.find((sibling) => sibling.id === selectedId) ?? null;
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

      <div className="showcase-tray-body">
        <TrayNoteCard
          collections={collections}
          current
          note={note}
          onOpenPhoto={() => onOpenCurrentImage?.(node)}
        />

        <div className="showcase-tray-list">
          {loading ? (
            <p className="showcase-tray-state">Loading siblings…</p>
          ) : null}
          {!loading && error ? (
            <div className="showcase-tray-error" role="alert">
              <p>{error}</p>
              <button
                className="button"
                onClick={() => setAttempt((current) => current + 1)}
                type="button"
              >
                Try again
              </button>
            </div>
          ) : null}
          {!loading && !error && siblings.length === 0 ? (
            <p className="showcase-tray-state">No siblings found.</p>
          ) : null}
          {!loading && !error
            ? siblings.map((sibling) => {
                const isHere = inShowcase.has(sibling.id);

                return (
                  <TrayNoteCard
                    collections={collections}
                    inShowcase={isHere}
                    key={sibling.id}
                    note={sibling}
                    onOpenPhoto={(trigger, image) =>
                      openPreview(
                        sibling,
                        image?.type === "back" ? "back" : "front",
                        trigger,
                      )
                    }
                    onSelect={selectSibling}
                    selected={sibling.id === selectedId}
                  />
                );
              })
            : null}
        </div>
      </div>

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
