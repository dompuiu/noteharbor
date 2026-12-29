/* oxlint-disable eslint/max-lines-per-function, eslint/sort-keys, unicorn/no-null -- Catalog card state composes focus, flip, and model getters in one reactive controller. */
import catalogCardStateHelpersModule, {
  type CatalogCardFlipState,
  type CatalogCardFocusAccessors,
  type CatalogCardHandlers,
  type CatalogCardModel,
  type CatalogCardStateOptions,
} from "./showcase-catalog-card-state-helpers";
import { createMemo, createSignal } from "solid-js";
import type CatalogCardImage from "./showcase-catalog-card-image";
import type CatalogGradeValue from "./showcase-catalog-card-grade-value";
import type DomainTypes from "../types/domain";
import reactiveModule from "../lib/reactive";

interface CatalogCardStateResult extends CatalogCardModel, CatalogCardHandlers {
  readonly cardButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly flipVisible: boolean;
  readonly swapped: boolean;
}

const {
    createCatalogCardHandlers: createCatalogCardHandlersSolid,
    resolveCatalogCardModel: resolveCatalogCardModelSolid,
  } = catalogCardStateHelpersModule,
  { createDomId: createDomIdSolid } = reactiveModule,
  useCatalogCardFocusAccessorsSolid =
    function useCatalogCardFocusAccessorsSolid(): CatalogCardFocusAccessors {
      const pointerState: {
          current: LockedHTMLButtonElement | undefined;
        } = { current: undefined },
        cardReference: LockedReferenceObject<LockedHTMLButtonElement | null> = {
          current: null,
        };
      return {
        blurPointerFocused: (): void => {
          const pointerFocusedSolid = pointerState.current;
          pointerState.current = undefined;
          pointerFocusedSolid?.blur();
        },
        cardButtonRef: cardReference,
        clearPointerFocus: (): void => {
          pointerState.current = undefined;
        },
        focusCardButton: (): void => {
          pointerState.current = cardReference.current ?? undefined;
          cardReference.current?.focus();
        },
      };
    },
  useCatalogCardFlipStateSolid =
    function useCatalogCardFlipStateSolid(): CatalogCardFlipState {
      const [hoveredSignal, setHovered] = createSignal(false),
        [focusedSignal, setFocused] = createSignal(false),
        [flippedSignal, setFlipped] = createSignal(false);
      return {
        get flipped(): boolean {
          return flippedSignal();
        },
        get focused(): boolean {
          return focusedSignal();
        },
        get hovered(): boolean {
          return hoveredSignal();
        },
        setFlipped,
        setFocused,
        setHovered,
      };
    },
  useCatalogCardStateSolid = function useCatalogCardStateSolid(
    optionsSolid: CatalogCardStateOptions,
  ): CatalogCardStateResult {
    const notesIdSolid = createDomIdSolid("catalog-card-notes"),
      resolvedSolid = createMemo((): CatalogCardModel =>
        resolveCatalogCardModelSolid(optionsSolid.node, notesIdSolid),
      ),
      focusAccessorsSolid = useCatalogCardFocusAccessorsSolid(),
      flipStateSolid = useCatalogCardFlipStateSolid(),
      controlsSolid = {
        get flipped(): boolean {
          return flipStateSolid.flipped;
        },
        get focused(): boolean {
          return flipStateSolid.focused;
        },
        get hovered(): boolean {
          return flipStateSolid.hovered;
        },
        setFlipped: flipStateSolid.setFlipped,
        setFocused: flipStateSolid.setFocused,
        setHovered: flipStateSolid.setHovered,
        blurPointerFocused: focusAccessorsSolid.blurPointerFocused,
        cardButtonRef: focusAccessorsSolid.cardButtonRef,
        clearPointerFocus: focusAccessorsSolid.clearPointerFocus,
        focusCardButton: focusAccessorsSolid.focusCardButton,
      },
      modelSolid: CatalogCardModel = {
        get backPath(): string | undefined {
          return resolvedSolid().backPath;
        },
        get code(): string {
          return resolvedSolid().code;
        },
        get date(): string {
          return resolvedSolid().date;
        },
        get denomination(): string {
          return resolvedSolid().denomination;
        },
        get entry(): boolean {
          return resolvedSolid().entry;
        },
        get grade(): CatalogGradeValue | undefined {
          return resolvedSolid().grade;
        },
        get hasDistinctBack(): boolean {
          return resolvedSolid().hasDistinctBack;
        },
        get image(): CatalogCardImage | undefined {
          return resolvedSolid().image;
        },
        get label(): string {
          return resolvedSolid().label;
        },
        get metaLine(): string {
          return resolvedSolid().metaLine;
        },
        get note(): DomainTypes.Note | undefined {
          return resolvedSolid().note;
        },
        get notes(): string {
          return resolvedSolid().notes;
        },
        get notesDescriptionId(): string | undefined {
          return resolvedSolid().notesDescriptionId;
        },
        get placeholderNotes(): string {
          return resolvedSolid().placeholderNotes;
        },
        get state(): DomainTypes.OwnershipState {
          return resolvedSolid().state;
        },
      },
      handlersSolid = createCatalogCardHandlersSolid(
        optionsSolid,
        modelSolid,
        controlsSolid,
      );
    return {
      get backPath(): string | undefined {
        return modelSolid.backPath;
      },
      cardButtonRef: focusAccessorsSolid.cardButtonRef,
      get code(): string {
        return modelSolid.code;
      },
      get date(): string {
        return modelSolid.date;
      },
      get denomination(): string {
        return modelSolid.denomination;
      },
      get entry(): boolean {
        return modelSolid.entry;
      },
      get flipVisible(): boolean {
        return (
          modelSolid.hasDistinctBack &&
          (flipStateSolid.hovered ||
            flipStateSolid.focused ||
            flipStateSolid.flipped)
        );
      },
      get grade(): CatalogGradeValue | undefined {
        return modelSolid.grade;
      },
      handleBlur: handlersSolid.handleBlur,
      handleFlipToggle: handlersSolid.handleFlipToggle,
      handleFocus: handlersSolid.handleFocus,
      handleKeyDown: handlersSolid.handleKeyDown,
      handleMouseEnter: handlersSolid.handleMouseEnter,
      handleMouseLeave: handlersSolid.handleMouseLeave,
      get hasDistinctBack(): boolean {
        return modelSolid.hasDistinctBack;
      },
      get image(): CatalogCardImage | undefined {
        return modelSolid.image;
      },
      get label(): string {
        return modelSolid.label;
      },
      get metaLine(): string {
        return modelSolid.metaLine;
      },
      get note(): DomainTypes.Note | undefined {
        return modelSolid.note;
      },
      get notes(): string {
        return modelSolid.notes;
      },
      get notesDescriptionId(): string | undefined {
        return modelSolid.notesDescriptionId;
      },
      openBody: handlersSolid.openBody,
      get placeholderNotes(): string {
        return modelSolid.placeholderNotes;
      },
      get state(): DomainTypes.OwnershipState {
        return modelSolid.state;
      },
      get swapped(): boolean {
        return modelSolid.hasDistinctBack && flipStateSolid.flipped;
      },
    };
  };

export default useCatalogCardStateSolid;
