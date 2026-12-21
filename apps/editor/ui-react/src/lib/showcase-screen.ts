import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import type { RefObject } from "react";
import showcaseTreeModule from "./showcase-tree";

// ── Local view-model types ────────────────────────────────────────────────
// The Showcase screen owns these shapes; the shared tree helpers and the
// Untyped presentational components are annotated at this boundary instead.

var { findNodeById: findNodeByIdRaw, showcaseNodeLabel } = showcaseTreeModule;

type PreviewKind = "front" | "back";
type CardFilter = "all" | "owned" | "seen" | "unseen";
type AddMode = "notes" | "grouping" | "catalog";

interface CardFilterOption {
  value: CardFilter;
  label: string;
  emptyText?: string;
  emptyTitle?: string;
}

type DragPlacement = "into" | "after" | "before";

interface DragTarget {
  placement: DragPlacement;
  nodeId?: number;
  parentId?: number;
  childId?: number;
}

interface DragState {
  sourceId: number;
  springId?: number;
  drawerId?: number;
  drawerTarget?: DragTarget;
  target?: DragTarget;
}

interface AddTarget {
  parent: DomainTypes.ShowcaseNode;
  afterId: number | undefined;
  mode: AddMode;
}

interface NameDialogBase {
  title: string;
  subtitle: string;
  label: string;
  initialValue: string;
  submitLabel: string;
  suggestionsLabel?: string;
  onDeleteSuggestion?: (category: DomainTypes.Category) => Promise<void>;
}

type NameDialogState =
  | (NameDialogBase & { kind: "add-category" })
  | (NameDialogBase & {
      kind: "rename";
      node: DomainTypes.ShowcaseNode;
      suggestions?: DomainTypes.Category[];
    });

interface EditingNote {
  id: number;
  collectionId: number | undefined;
  nodeId: number;
}

interface PresentationNote {
  nodeId: number;
  note: DomainTypes.Note;
}

interface ShowcasePreviewItem {
  alt: string;
  kind: PreviewKind;
  label: string;
  nodeId: number;
  note: DomainTypes.Note;
  noteId: number;
  noteLabel: string;
  src: string;
  thumb: string;
}

interface MeterAria {
  role?: "progressbar";
  "aria-label"?: string;
  "aria-valuemax"?: number;
  "aria-valuemin"?: number;
  "aria-valuenow"?: number;
  "aria-valuetext"?: string;
  "aria-hidden"?: "true";
}

interface ActionMenuItem {
  key: string;
  label: string;
  icon: string;
  danger?: boolean;
  disabled?: boolean;
  separated?: boolean;
  shortcut?: string;
  href?: string;
  onSelect?: () => void;
}

// One selector for the canvas's focusable card stops: real cards plus the
// Ghost add cards at each level. Keeping it in one place stops the keyboard
// Walk and the click target from drifting apart.
const SHOWCASE_CARD_SELECTOR = ".showcase-card, .showcase-ghost-add",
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
  // Narrow the shared walker's id to the screen's non-undefined state.
  findNodeById = function findNodeById(
    nodes: DomainTypes.ShowcaseNode[],
    nodeId: number | undefined,
  ): DomainTypes.ShowcaseNode | undefined {
    if (nodeId == undefined) {
      return undefined;
    }
    return findNodeByIdRaw(nodes, nodeId);
  },
  // The grid's drag snapshot is handed over as `unknown`; accept only the shape
  // The canvas reads.
  isDragState = function isDragState(value: unknown): value is DragState {
    return (
      typeof value === "object" &&
      value != undefined &&
      "sourceId" in value &&
      typeof (value as { sourceId?: unknown }).sourceId === "number"
    );
  },
  // A caught value is `unknown` in strict mode; the API rejects with an Error,
  // So read its message and otherwise fall back to the caller's copy.
  errorText = function errorText(error: unknown, fallback: string): string {
    if (error instanceof Error && error.message) {
      return error.message;
    }
    return fallback;
  },
  // Focus a control inside the showcase canvas on the next frame. Closers and
  // State flips remount the trigger, so the lookup waits for the committed DOM.
  // The frame can also carry the collector somewhere else first — opening a
  // Card's actions menu, say — so the hand-off only fires while focus is still
  // Where the change left it, or on the body once the old control is gone.
  focusShowcaseControl = function focusShowcaseControl(
    sectionReference: RefObject<HTMLElement | null>,
    selector: string,
  ) {
    const focusedWhenScheduled = document.activeElement;

    requestAnimationFrame(() => {
      const focused = document.activeElement;

      if (focused !== document.body && focused !== focusedWhenScheduled) {
        return;
      }

      sectionReference.current?.querySelector<HTMLElement>(selector)?.focus();
    });
  },
  // The card stop for one tree node. Focus hand-offs build this in several
  // Places, so the selector shape lives with the constant above.
  showcaseCardSelector = function showcaseCardSelector(nodeId: number) {
    return `.showcase-card[data-showcase-node-id="${nodeId}"]`;
  },
  // The canvas-level outcome line for an in-flight drag. It reads the tree that
  // Is on screen, so a level that vanished mid-drag falls back to a plain label.
  dragOutcomeLabel = function dragOutcomeLabel(
    state: DragState | undefined,
    nodes: DomainTypes.ShowcaseNode[],
  ): string {
    if (!state) {
      return "";
    }

    const springLabel = springOutcomeLabel(nodes, state);

    if (springLabel != undefined) {
      return springLabel;
    }

    if (state.drawerTarget) {
      return drawerOutcomeLabel(nodes, state);
    }

    if (state.target) {
      return targetOutcomeLabel(nodes, state.target);
    }

    return fallbackDragOutcomeLabel(nodes, state);
  },
  // The meter's ARIA is a progressbar only when the level has cards. A zero-range
  // Bar is decoration, so it hides itself instead of reporting 0 of 0.
  showcaseMeterAria = function showcaseMeterAria(levelTotals: {
    total: number;
    owned: number;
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
  // The ownership write carries every editable field back, because the notes
  // Endpoint replaces the record rather than patching one flag.
  noteOwnershipPayload = function noteOwnershipPayload(
    note: DomainTypes.Note,
    isOwned: boolean,
  ): ApiTypes.NoteInput {
    let tagsValue: DomainTypes.Note["tags"];
    if (Array.isArray(note.tags)) {
      tagsValue = note.tags;
    } else {
      tagsValue = [];
    }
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
      tags: tagsValue
        .map((tag) => {
          if (typeof tag === "string") {
            return tag;
          }
          return tag.name;
        })
        .filter(Boolean),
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
  },
  placementWord = function placementWord(
    placement: DragPlacement,
    isCapitalized: boolean,
  ): string {
    if (placement === "after") {
      if (isCapitalized) {
        return "After";
      }
      return "after";
    }

    if (isCapitalized) {
      return "Before";
    }
    return "before";
  },
  nodeLabelById = function nodeLabelById(
    nodes: DomainTypes.ShowcaseNode[],
    nodeId: number | undefined,
  ): string {
    return showcaseNodeLabel(findNodeById(nodes, nodeId));
  },
  springOutcomeLabel = function springOutcomeLabel(
    nodes: DomainTypes.ShowcaseNode[],
    state: DragState,
  ): string | undefined {
    if (state.springId == undefined) {
      return undefined;
    }

    return `Hold to open “${nodeLabelById(nodes, state.springId)}” · release appends`;
  },
  drawerOutcomeLabel = function drawerOutcomeLabel(
    nodes: DomainTypes.ShowcaseNode[],
    state: DragState,
  ): string {
    const target = state.drawerTarget;

    if (!target) {
      return "";
    }

    if (target.placement === "into") {
      return `Into “${nodeLabelById(nodes, target.parentId)}” · end`;
    }

    return drawerTargetPlacementLabel(nodes, state.drawerId, target);
  },
  drawerTargetPlacementLabel = function drawerTargetPlacementLabel(
    nodes: DomainTypes.ShowcaseNode[],
    drawerId: number | undefined,
    target: DragTarget,
  ): string {
    const groupLabel = nodeLabelById(nodes, drawerId),
      childLabel = nodeLabelById(nodes, target.childId),
      word = placementWord(target.placement, false);

    return `Inside “${groupLabel}” · ${word} “${childLabel}”`;
  },
  targetOutcomeLabel = function targetOutcomeLabel(
    nodes: DomainTypes.ShowcaseNode[],
    target: DragTarget,
  ): string {
    if (target.placement === "into") {
      return `Into “${nodeLabelById(nodes, target.nodeId)}” · end`;
    }

    const word = placementWord(target.placement, true);

    return `${word} “${nodeLabelById(nodes, target.nodeId)}”`;
  },
  fallbackDragOutcomeLabel = function fallbackDragOutcomeLabel(
    nodes: DomainTypes.ShowcaseNode[],
    state: DragState,
  ): string {
    if (state.drawerId != undefined) {
      return `Inside “${nodeLabelById(nodes, state.drawerId)}” · between rows to place precisely`;
    }

    return `Moving “${nodeLabelById(nodes, state.sourceId)}” · edges reorder, middle nests`;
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
