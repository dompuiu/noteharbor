/* oxlint-disable eslint/capitalized-comments, eslint/max-lines, typescript/prefer-readonly-parameter-types, unicorn-js/no-adjacent-block-comments -- The showcase-screen module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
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
const {
    dragOutcomeLabel: dragOutcomeLabelSolid,
    /* jscpd:ignore-end */
    findNodeById: findNodeByIdSolid,
  } = showcaseScreenDragLabelsModule,
  {
    parseShowcaseNodeIdSelector: parseShowcaseNodeIdSelectorSolid,
    isShowcaseGridNodeRevealed: isShowcaseGridNodeRevealedSolid,
  } = showcaseGridFocusModule,
  SHOWCASE_CARD_SELECTORSolid = ".showcase-card, .showcase-ghost-add",
  CARD_FILTERSSolid: CardFilterOption[] = [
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
  isDragStateSolid = function isDragStateSolid(
    valueSolid: unknown,
  ): valueSolid is DragState {
    return (
      typeof valueSolid === "object" &&
      valueSolid !== null &&
      "sourceId" in valueSolid &&
      typeof (valueSolid as { sourceId?: unknown }).sourceId === "number"
    );
  },
  // A caught value is `unknown` in strict mode; the API rejects with an Error,
  // So read its message and otherwise fall back to the caller's copy.
  errorTextSolid = function errorTextSolid(
    errorSolid: unknown,
    fallbackSolid: string,
  ): string {
    if (Error.isError(errorSolid) && errorSolid.message) {
      return errorSolid.message;
    }
    return fallbackSolid;
  },
  // Focus a control inside the showcase canvas on the next frame. Closers and
  // State flips remount the trigger, so the lookup waits for the committed DOM.
  // The frame can also carry the collector somewhere else first — opening a
  // Card's actions menu, say — so the hand-off only fires while focus is still
  // Where the change left it, or on the body once the old control is gone.
  hasFocusedDirectShowcaseControlSolid =
    function hasFocusedDirectShowcaseControlSolid(
      sectionSolid: LockedHTMLElement,
      selectorSolid: string,
    ): boolean {
      const directSolid =
        sectionSolid.querySelector<HTMLElement>(selectorSolid);
      if (directSolid) {
        directSolid.focus();
        return true;
      }
      return false;
    },
  revealShowcaseControlTargetSolid = function revealShowcaseControlTargetSolid(
    sectionReferenceSolid: LockedReferenceObject<LockedHTMLElement | null>,
    selectorSolid: string,
  ): void {
    const sectionSolid = sectionReferenceSolid.current,
      nodeIdSolid = parseShowcaseNodeIdSelectorSolid(selectorSolid);
    if (
      !sectionSolid ||
      hasFocusedDirectShowcaseControlSolid(sectionSolid, selectorSolid)
    ) {
      return;
    }
    if (nodeIdSolid !== undefined) {
      isShowcaseGridNodeRevealedSolid(
        domTypeGuards.requireElement(sectionSolid),
        nodeIdSolid,
        selectorSolid,
      );
    }
  },
  focusShowcaseControlSolid = function focusShowcaseControlSolid(
    sectionReferenceSolid: LockedReferenceObject<LockedHTMLElement | null>,
    selectorSolid: string,
  ): void {
    const focusedWhenScheduledSolid = document.activeElement;

    requestAnimationFrame(() => {
      const focusedSolid = document.activeElement;

      if (
        focusedSolid !== document.body &&
        focusedSolid !== focusedWhenScheduledSolid
      ) {
        return;
      }
      revealShowcaseControlTargetSolid(sectionReferenceSolid, selectorSolid);
    });
  },
  // The card stop for one tree node. Focus hand-offs build this in several
  // Places, so the selector shape lives with the constant above.
  showcaseCardSelectorSolid = function showcaseCardSelectorSolid(
    nodeIdSolid: number,
  ): string {
    return `.showcase-card[data-showcase-node-id="${nodeIdSolid}"]`;
  },
  // The meter's ARIA is a progressbar only when the level has cards. A zero-range
  // Bar is decoration, so it hides itself instead of reporting 0 of 0.
  showcaseMeterAriaSolid = function showcaseMeterAriaSolid(levelTotalsSolid: {
    readonly total: number;
    readonly owned: number;
  }): MeterAria {
    if (levelTotalsSolid.total <= 0) {
      return { "aria-hidden": "true" };
    }

    return {
      "aria-label": "Owned cards",
      "aria-valuemax": levelTotalsSolid.total,
      "aria-valuemin": 0,
      "aria-valuenow": levelTotalsSolid.owned,
      "aria-valuetext": `${levelTotalsSolid.owned} of ${levelTotalsSolid.total} owned`,
      role: "progressbar",
    };
  },
  tagNameFromSolid = function tagNameFromSolid(tagSolid: unknown): string {
    if (typeof tagSolid === "string") {
      return tagSolid;
    }
    if (
      typeof tagSolid === "object" &&
      tagSolid !== null &&
      "name" in tagSolid
    ) {
      const nameSolid: unknown = Reflect.get(tagSolid, "name");
      if (typeof nameSolid === "string") {
        return nameSolid;
      }
    }
    return "";
  },
  noteOwnershipTagsSolid = function noteOwnershipTagsSolid(
    noteSolid: DomainTypes.Note,
  ): readonly string[] {
    if (!Array.isArray(noteSolid.tags)) {
      return [];
    }
    const tagsValueSolid: readonly unknown[] = noteSolid.tags;
    return tagsValueSolid
      .map((tagSolid) => tagNameFromSolid(tagSolid))
      .filter(Boolean);
  },
  // The ownership write carries every editable field back, because the notes
  // Endpoint replaces the record rather than patching one flag.
  noteOwnershipPayloadSolid = function noteOwnershipPayloadSolid(
    noteSolid: DomainTypes.Note,
    isOwnedSolid: boolean,
  ): ApiTypes.NoteInput {
    return {
      catalog_number: noteSolid.catalog_number ?? "",
      denomination: noteSolid.denomination ?? "",
      grade: noteSolid.grade ?? "",
      grading_company: noteSolid.grading_company ?? "",
      issue_date: noteSolid.issue_date ?? "",
      notes: noteSolid.notes ?? "",
      owned: isOwnedSolid,
      scraped_data: noteSolid.scraped_data ?? undefined,
      serial: noteSolid.serial ?? "",
      tags: noteOwnershipTagsSolid(noteSolid),
      url: noteSolid.url ?? "",
      watermark: noteSolid.watermark ?? "",
    };
  },
  showcaseScreenModuleSolid = {
    CARD_FILTERS: CARD_FILTERSSolid,
    SHOWCASE_CARD_SELECTOR: SHOWCASE_CARD_SELECTORSolid,
    dragOutcomeLabel: dragOutcomeLabelSolid,
    errorText: errorTextSolid,
    findNodeById: findNodeByIdSolid,
    focusShowcaseControl: focusShowcaseControlSolid,
    isDragState: isDragStateSolid,
    noteOwnershipPayload: noteOwnershipPayloadSolid,
    showcaseCardSelector: showcaseCardSelectorSolid,
    showcaseMeterAria: showcaseMeterAriaSolid,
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

export default showcaseScreenModuleSolid;
