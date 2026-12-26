import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import type ShowcaseScreenDragTypes from "./showcase-screen-drag-types";
import domTypeGuards from "./dom-guards";
import showcaseGridFocusModule from "./showcase-grid-focus";
import showcaseScreenDragLabelsModule from "./showcase-screen-drag-labels";

// ── Local view-model types ────────────────────────────────────────────────
// The Showcase screen owns these shapes; the shared tree helpers and the
// Untyped presentational components are annotated at this boundary instead.

type DragState = ShowcaseScreenDragTypes["DragState"];

type PreviewKind = "front" | "back";
type CardFilter = "all" | "owned" | "seen" | "unseen";
type AddMode = "notes" | "grouping" | "catalog";

interface CardFilterOption {
  readonly value: CardFilter;
  readonly label: string;
  readonly emptyText?: string;
  readonly emptyTitle?: string;
}

interface AddTarget {
  readonly parent: DomainTypes.ShowcaseNode;
  readonly afterId: number | undefined;
  readonly mode: AddMode;
}

interface NameDialogBase {
  readonly title: string;
  readonly subtitle: string;
  readonly label: string;
  readonly initialValue: string;
  readonly submitLabel: string;
  readonly suggestionsLabel?: string;
  readonly onDeleteSuggestion?: (
    category: DomainTypes.Category,
  ) => Promise<void>;
}

type NameDialogState =
  | (NameDialogBase & { readonly kind: "add-category" })
  | (NameDialogBase & {
      readonly kind: "rename";
      readonly node: DomainTypes.ShowcaseNode;
      readonly suggestions?: readonly DomainTypes.Category[];
    });

interface EditingNote {
  readonly id: number;
  readonly collectionId: number | undefined;
  readonly nodeId: number;
}

interface PresentationNote {
  readonly nodeId: number;
  readonly note: DomainTypes.Note;
}

interface ShowcasePreviewItem {
  readonly alt: string;
  readonly kind: PreviewKind;
  readonly label: string;
  readonly nodeId: number;
  readonly note: DomainTypes.Note;
  readonly noteId: number;
  readonly noteLabel: string;
  readonly src: string;
  readonly thumb: string;
}

interface MeterAria {
  readonly role?: "progressbar";
  readonly "aria-label"?: string;
  readonly "aria-valuemax"?: number;
  readonly "aria-valuemin"?: number;
  readonly "aria-valuenow"?: number;
  readonly "aria-valuetext"?: string;
  readonly "aria-hidden"?: "true";
}

interface ActionMenuItem {
  readonly key: string;
  readonly label: string;
  readonly icon: string;
  readonly danger?: boolean;
  readonly disabled?: boolean;
  readonly separated?: boolean;
  readonly shortcut?: string;
  readonly href?: string;
  readonly onSelect?: () => void;
}

// One selector for the canvas's focusable card stops: real cards plus the
// Ghost add cards at each level. Keeping it in one place stops the keyboard
// Walk and the click target from drifting apart.
const { dragOutcomeLabel, findNodeById } = showcaseScreenDragLabelsModule,
  { parseShowcaseNodeIdSelector, isShowcaseGridNodeRevealed } =
    showcaseGridFocusModule,
  SHOWCASE_CARD_SELECTOR = ".showcase-card, .showcase-ghost-add",
  CARD_FILTERS: CardFilterOption[] = [
    { label: "All", value: "all" },
    {
      emptyText: "Mark a seen card owned to see it here.",
      emptyTitle: "No owned cards.",
      label: "Owned",
      value: "owned",
    },
    {
      emptyText: "Every card here is owned or unseen.",
      emptyTitle: "No seen cards.",
      label: "Seen",
      value: "seen",
    },
    {
      emptyText: "No unseen cards here.",
      emptyTitle: "No unseen cards.",
      label: "Unseen",
      value: "unseen",
    },
  ],
  // The grid's drag snapshot is handed over as `unknown`; accept only the shape
  // The canvas reads.
  isDragState = function isDragState(value: unknown): value is DragState {
    return (
      typeof value === "object" &&
      value !== null &&
      "sourceId" in value &&
      typeof (value as { sourceId?: unknown }).sourceId === "number"
    );
  },
  // A caught value is `unknown` in strict mode; the API rejects with an Error,
  // So read its message and otherwise fall back to the caller's copy.
  errorText = function errorText(error: unknown, fallback: string): string {
    if (Error.isError(error) && error.message) {
      return error.message;
    }
    return fallback;
  },
  // Focus a control inside the showcase canvas on the next frame. Closers and
  // State flips remount the trigger, so the lookup waits for the committed DOM.
  // The frame can also carry the collector somewhere else first — opening a
  // Card's actions menu, say — so the hand-off only fires while focus is still
  // Where the change left it, or on the body once the old control is gone.
  hasFocusedDirectShowcaseControl = function hasFocusedDirectShowcaseControl(
    section: LockedHTMLElement,
    selector: string,
  ): boolean {
    const direct = section.querySelector<HTMLElement>(selector);
    if (direct) {
      direct.focus();
      return true;
    }
    return false;
  },
  revealShowcaseControlTarget = function revealShowcaseControlTarget(
    sectionReference: LockedReferenceObject<LockedHTMLElement | null>,
    selector: string,
  ): void {
    const section = sectionReference.current,
      nodeId = parseShowcaseNodeIdSelector(selector);
    if (!section || hasFocusedDirectShowcaseControl(section, selector)) {
      return;
    }
    if (nodeId !== undefined) {
      isShowcaseGridNodeRevealed(
        domTypeGuards.requireElement(section),
        nodeId,
        selector,
      );
    }
  },
  focusShowcaseControl = function focusShowcaseControl(
    sectionReference: LockedReferenceObject<LockedHTMLElement | null>,
    selector: string,
  ): void {
    const focusedWhenScheduled = document.activeElement;

    requestAnimationFrame(() => {
      const focused = document.activeElement;

      if (focused !== document.body && focused !== focusedWhenScheduled) {
        return;
      }
      revealShowcaseControlTarget(sectionReference, selector);
    });
  },
  // The card stop for one tree node. Focus hand-offs build this in several
  // Places, so the selector shape lives with the constant above.
  showcaseCardSelector = function showcaseCardSelector(nodeId: number): string {
    return `.showcase-card[data-showcase-node-id="${nodeId}"]`;
  },
  // The meter's ARIA is a progressbar only when the level has cards. A zero-range
  // Bar is decoration, so it hides itself instead of reporting 0 of 0.
  showcaseMeterAria = function showcaseMeterAria(levelTotals: {
    readonly total: number;
    readonly owned: number;
  }): MeterAria {
    if (levelTotals.total <= 0) {
      return { "aria-hidden": "true" };
    }

    return {
      "aria-label": "Owned cards",
      "aria-valuemax": levelTotals.total,
      "aria-valuemin": 0,
      "aria-valuenow": levelTotals.owned,
      "aria-valuetext": `${levelTotals.owned} of ${levelTotals.total} owned`,
      role: "progressbar",
    };
  },
  tagNameFrom = function tagNameFrom(tag: unknown): string {
    if (typeof tag === "string") {
      return tag;
    }
    if (typeof tag === "object" && tag !== null && "name" in tag) {
      const name: unknown = Reflect.get(tag, "name");
      if (typeof name === "string") {
        return name;
      }
    }
    return "";
  },
  noteOwnershipTags = function noteOwnershipTags(
    note: DomainTypes.Note,
  ): readonly string[] {
    if (!Array.isArray(note.tags)) {
      return [];
    }
    const tagsValue: readonly unknown[] = note.tags;
    return tagsValue.map((tag) => tagNameFrom(tag)).filter(Boolean);
  },
  // The ownership write carries every editable field back, because the notes
  // Endpoint replaces the record rather than patching one flag.
  noteOwnershipPayload = function noteOwnershipPayload(
    note: DomainTypes.Note,
    isOwned: boolean,
  ): ApiTypes.NoteInput {
    return {
      catalog_number: note.catalog_number ?? "",
      denomination: note.denomination ?? "",
      grade: note.grade ?? "",
      grading_company: note.grading_company ?? "",
      issue_date: note.issue_date ?? "",
      notes: note.notes ?? "",
      owned: isOwned,
      scraped_data: note.scraped_data ?? undefined,
      serial: note.serial ?? "",
      tags: noteOwnershipTags(note),
      url: note.url ?? "",
      watermark: note.watermark ?? "",
    };
  },
  showcaseScreenModule = {
    CARD_FILTERS,
    SHOWCASE_CARD_SELECTOR,
    dragOutcomeLabel,
    errorText,
    findNodeById,
    focusShowcaseControl,
    isDragState,
    noteOwnershipPayload,
    showcaseCardSelector,
    showcaseMeterAria,
  };

// eslint-disable-next-line import/no-named-export -- Named type exports: the module default is its runtime value.
export type {
  ActionMenuItem,
  AddMode,
  AddTarget,
  CardFilter,
  CardFilterOption,
  DragState,
  EditingNote,
  MeterAria,
  NameDialogBase,
  NameDialogState,
  PresentationNote,
  PreviewKind,
  ShowcasePreviewItem,
};

export default showcaseScreenModule;
