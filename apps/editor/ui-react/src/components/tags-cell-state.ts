import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import interactionsModule from "./tags-cell-interactions";
import tagsCellPositionModule from "./tags-cell-position";

interface PopoverPosition {
  readonly left: number;
  readonly top: number;
}

interface ButtonReference {
  readonly current: LockedHTMLButtonElement | null;
}

interface DivReference {
  readonly current: LockedHTMLDivElement | null;
}

interface TagsPopoverState {
  readonly isOpen: boolean;
  readonly popoverHeightReference: { readonly current: number | undefined };
  readonly popoverPosition: PopoverPosition | undefined;
  readonly popoverReference: DivReference;
  readonly setIsOpen: Dispatch<SetStateAction<boolean>>;
  readonly setPopoverPosition: Dispatch<
    SetStateAction<PopoverPosition | undefined>
  >;
  readonly triggerReference: ButtonReference;
}

interface TagsPopoverModel extends TagsPopoverState {
  readonly containerReference: DivReference;
  readonly timers: ReturnType<typeof interactionsModule.useTagsTimers>;
}

const { observePopoverPosition, repositionPopover } = tagsCellPositionModule,
  { createPopoverEventHandlers, createTriggerEventHandlers, useTagsTimers } =
    interactionsModule,
  useTagsPopoverState = function useTagsPopoverState(): TagsPopoverState {
    const triggerReference = useRef<HTMLButtonElement | null>(null),
      popoverReference = useRef<HTMLDivElement | null>(null),
      popoverHeightReference = useRef<number | undefined>(undefined),
      [isOpen, setIsOpen] = useState(false),
      [popoverPosition, setPopoverPosition] = useState<
        PopoverPosition | undefined
      >();
    return {
      isOpen,
      popoverHeightReference,
      popoverPosition,
      popoverReference,
      setIsOpen,
      setPopoverPosition,
      triggerReference,
    };
  },
  observeOpenPopover = function observeOpenPopover(
    state: TagsPopoverState,
  ): (() => void) | undefined {
    const trigger = state.triggerReference.current;
    if (!trigger) {
      state.setIsOpen(false);
      return undefined;
    }
    return observePopoverPosition({
      popoverHeightRef: state.popoverHeightReference,
      setIsOpen: state.setIsOpen,
      setPopoverPosition: state.setPopoverPosition,
      trigger,
      triggerRef: state.triggerReference,
    });
  },
  usePopoverObserver = function usePopoverObserver(
    state: TagsPopoverState,
  ): void {
    const syncPopoverObserver = useEffectEvent((): undefined | (() => void) => {
      if (!state.isOpen) {
        Reflect.set(state.popoverHeightReference, "current", undefined);
        return undefined;
      }
      return observeOpenPopover(state);
    });
    useEffect(() => syncPopoverObserver(), [state.isOpen]);
  },
  // The first pass above has to guess the popover's height, since it hasn't
  // Rendered yet. Once it has, re-derive `top` from its actual height so a
  // Short tag list doesn't get positioned as if it were the max height.
  usePopoverReposition = function usePopoverReposition(
    state: TagsPopoverState,
  ): void {
    const syncPopoverReposition = useEffectEvent((): void => {
      repositionPopover({
        isOpen: state.isOpen,
        popoverHeightRef: state.popoverHeightReference,
        popoverPosition: state.popoverPosition,
        popoverRef: state.popoverReference,
        setPopoverPosition: state.setPopoverPosition,
        triggerRef: state.triggerReference,
      });
    });
    useLayoutEffect(() => {
      syncPopoverReposition();
    }, [state.isOpen, state.popoverPosition]);
  },
  useTagsPopover = function useTagsPopover(): TagsPopoverModel {
    const containerReference = useRef<HTMLDivElement | null>(null),
      state = useTagsPopoverState(),
      timers = useTagsTimers(state.setIsOpen);
    usePopoverObserver(state);
    usePopoverReposition(state);
    return { ...state, containerReference, timers };
  },
  tagsCellStateModule = {
    createPopoverEventHandlers,
    createTriggerEventHandlers,
    useTagsPopover,
  };

export default tagsCellStateModule;
