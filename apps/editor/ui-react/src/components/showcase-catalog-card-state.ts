"use no memo";

import {
  type Dispatch,
  type SetStateAction,
  useId,
  useRef,
  useState,
} from "react";
import type CatalogCardImage from "./showcase-catalog-card-image";
import type CatalogGradeValue from "./showcase-catalog-card-grade-value";
import type DomainTypes from "../types/domain";
import catalogCardStateHelpersModule from "./showcase-catalog-card-state-helpers";

interface CatalogCardStateOptions {
  readonly node: DomainTypes.ShowcaseNode;
  readonly onOpenNote?: (
    node: DomainTypes.ShowcaseNode,
    side: "front" | "back",
  ) => void;
  readonly onPresent?: (node: DomainTypes.ShowcaseNode) => void;
}

interface CatalogCardStateResult {
  readonly backPath: string | undefined;
  readonly cardButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly code: string;
  readonly date: string;
  readonly denomination: string;
  readonly entry: boolean;
  readonly flipVisible: boolean;
  readonly grade: CatalogGradeValue | undefined;
  readonly handleBlur: (
    event: LockedReactFocusEvent<LockedHTMLDivElement>,
  ) => void;
  readonly handleFlipToggle: (isViaPointer: boolean) => void;
  readonly handleFocus: () => void;
  readonly handleKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly handleMouseEnter: () => void;
  readonly handleMouseLeave: () => void;
  readonly hasDistinctBack: boolean;
  readonly image: CatalogCardImage | undefined;
  readonly label: string;
  readonly metaLine: string;
  readonly note: DomainTypes.Note | undefined;
  readonly notes: string;
  readonly notesDescriptionId: string | undefined;
  readonly openBody: () => void;
  readonly placeholderNotes: string;
  readonly state: DomainTypes.OwnershipState;
  readonly swapped: boolean;
}

interface CatalogCardFlipState {
  readonly flipped: boolean;
  readonly focused: boolean;
  readonly hovered: boolean;
  readonly setFlipped: Dispatch<SetStateAction<boolean>>;
  readonly setFocused: Dispatch<SetStateAction<boolean>>;
  readonly setHovered: Dispatch<SetStateAction<boolean>>;
}

interface CatalogCardFocusAccessors {
  readonly blurPointerFocused: () => void;
  readonly cardButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly clearPointerFocus: () => void;
  readonly focusCardButton: () => void;
}

const { createCatalogCardHandlers, resolveCatalogCardModel } =
    catalogCardStateHelpersModule,
  useCatalogCardFocusAccessors =
    function useCatalogCardFocusAccessors(): CatalogCardFocusAccessors {
      const pointer = useRef<LockedHTMLButtonElement | undefined>(undefined),
        card = useRef<LockedHTMLButtonElement | null>(null);
      return {
        blurPointerFocused: (): void => {
          const pointerFocused = pointer.current;
          pointer.current = undefined;
          pointerFocused?.blur();
        },
        cardButtonRef: card,
        clearPointerFocus: (): void => {
          pointer.current = undefined;
        },
        focusCardButton: (): void => {
          pointer.current = card.current ?? undefined;
          card.current?.focus();
        },
      };
    },
  useCatalogCardFlipState =
    function useCatalogCardFlipState(): CatalogCardFlipState {
      const [hovered, setHovered] = useState(false),
        [focused, setFocused] = useState(false),
        [flipped, setFlipped] = useState(false);
      return {
        flipped,
        focused,
        hovered,
        setFlipped,
        setFocused,
        setHovered,
      };
    },
  useCatalogCardState = function useCatalogCardState(
    options: CatalogCardStateOptions,
  ): CatalogCardStateResult {
    const notesId = useId(),
      model = resolveCatalogCardModel(options.node, notesId),
      focusAccessors = useCatalogCardFocusAccessors(),
      flipState = useCatalogCardFlipState(),
      controls = { ...focusAccessors, ...flipState },
      handlers = createCatalogCardHandlers(options, model, controls),
      swapped = model.hasDistinctBack && flipState.flipped;
    return {
      ...model,
      ...handlers,
      cardButtonRef: focusAccessors.cardButtonRef,
      flipVisible:
        model.hasDistinctBack &&
        (flipState.hovered || flipState.focused || swapped),
      swapped,
    };
  };

export default useCatalogCardState;
