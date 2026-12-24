import type {
  CursorStop,
  IconName,
  RowScope,
  RowTarget,
  SidebarDropTarget,
  SidebarItem,
} from "./sidebar-model";
import type { Dispatch, SetStateAction } from "react";
import type { NavigateFunction } from "react-router-dom";

declare global {
  interface UseSidebarControllerOptions {
    readonly beginPendingCollection: () => void;
    readonly collections: readonly DomainTypes.Collection[];
    readonly createShowcase: (name?: string) => Promise<DomainTypes.Showcase>;
    readonly discardPendingCollection: () => boolean;
    readonly pageFocusRef?: LockedReferenceObject<LockedHTMLElement | null>;
    readonly pendingCollection: { readonly name: string } | undefined;
    readonly reorderCollections: (ids: readonly number[]) => Promise<unknown>;
    readonly reorderShowcases: (ids: readonly number[]) => Promise<unknown>;
    readonly showcases: readonly DomainTypes.Showcase[];
    readonly toastHost:
      | LockedReferenceObject<UiTypes.ToastHandle | null>
      | undefined;
  }
  interface SidebarControllerStateResult {
    readonly cursorIndex: number | undefined;
    readonly groups: readonly {
      readonly id: string;
      readonly icon: IconName;
      readonly label: string;
      readonly items: readonly SidebarItem[];
    }[];
    readonly linksRef: LockedReferenceObject<
      readonly (LockedHTMLElement | null)[]
    >;
    readonly navRef: LockedReferenceObject<LockedHTMLElement | null>;
    readonly pinIndex: number;
    readonly pinned: boolean;
    readonly setCursorIndex: Dispatch<SetStateAction<number | undefined>>;
    readonly stopIndexByKey: Map<string, number>;
    readonly togglePinned: () => void;
  }
  interface SidebarControllerActionResult {
    readonly clearDrag: () => void;
    readonly dragActive: boolean;
    readonly draggedRow: RowTarget | undefined;
    readonly dropRow: (
      scope: RowScope,
      id: number | string,
      placement: "before" | "after",
    ) => Promise<void>;
    readonly dropTarget: SidebarDropTarget | undefined;
    readonly handleActionClick: (item: SidebarItem) => void;
    readonly handleLinkClick: (to: string) => void;
    readonly leaveDropTarget: (scope: RowScope, id: number | string) => void;
    readonly moveBounds: (item: SidebarItem) => {
      canMoveDown: boolean;
      canMoveUp: boolean;
    };
    readonly moveRow: (
      item: SidebarItem,
      direction: number,
      { jump }?: { readonly jump?: boolean },
    ) => Promise<void>;
    readonly startDrag: (
      scope: RowScope,
      id: number | string,
      event: LockedReactDragEvent<LockedHTMLElement>,
    ) => void;
    readonly updateDropTarget: (
      scope: RowScope,
      id: number | string,
      event: LockedReactDragEvent<LockedHTMLElement>,
    ) => void;
  }
  interface SidebarControllerResult
    extends SidebarControllerStateResult, SidebarControllerActionResult {}
  interface SidebarModel {
    readonly cursorStops: LockNode<readonly CursorStop[]>;
    readonly groups: LockNode<
      readonly {
        readonly id: string;
        readonly icon: IconName;
        readonly label: string;
        readonly items: readonly SidebarItem[];
      }[]
    >;
    readonly pinIndex: number;
    readonly stopIndexByKey: ReadonlyMap<string, number>;
  }
  interface SidebarCursorState {
    readonly cursorIndex: number | undefined;
    readonly linksReference: LockedReferenceObject<
      readonly (LockedHTMLElement | null)[]
    >;
    readonly navReference: LockedReferenceObject<LockedHTMLElement | null>;
    readonly pendingMoveFocusReference: LockedReferenceObject<
      LockNode<RowTarget | undefined>
    >;
    readonly setCursorIndex: Dispatch<SetStateAction<number | undefined>>;
  }
  type SidebarNavigate = NavigateFunction;
  interface SidebarBaseModel extends UseSidebarControllerOptions, SidebarModel {
    readonly navigate: SidebarNavigate;
    readonly pathname: string;
  }
  interface SidebarBase extends SidebarBaseModel, SidebarCursorState {
    readonly pinned: boolean;
    readonly togglePinned: () => void;
  }
  interface UseSidebarReorderOptions {
    readonly collections: readonly DomainTypes.Collection[];
    readonly focusRowAfterMove: (
      scope: RowScope,
      rowId: number | string | undefined,
    ) => void;
    readonly navRef: LockedReferenceObject<LockedHTMLElement | null>;
    readonly pendingMoveFocusRef: LockedReferenceObject<RowTarget | undefined>;
    readonly reorderCollections: (ids: readonly number[]) => Promise<unknown>;
    readonly reorderShowcases: (ids: readonly number[]) => Promise<unknown>;
    readonly showcases: readonly DomainTypes.Showcase[];
    readonly toast: (message: string, tone: "danger" | "info") => void;
  }
  interface SidebarReorderResult {
    readonly clearDrag: () => void;
    readonly dragActive: boolean;
    readonly draggedRow: RowTarget | undefined;
    readonly dropRow: (
      scope: RowScope,
      id: number | string,
      placement: "before" | "after",
    ) => Promise<void>;
    readonly dropTarget: SidebarDropTarget | undefined;
    readonly leaveDropTarget: (scope: RowScope, id: number | string) => void;
    readonly moveBounds: (item: SidebarItem) => {
      canMoveDown: boolean;
      canMoveUp: boolean;
    };
    readonly moveRow: (
      item: SidebarItem,
      direction: number,
      { jump }?: { readonly jump?: boolean },
    ) => Promise<void>;
    readonly startDrag: (
      scope: RowScope,
      id: number | string,
      event: LockedReactDragEvent<LockedHTMLElement>,
    ) => void;
    readonly updateDropTarget: (
      scope: RowScope,
      id: number | string,
      event: LockedReactDragEvent<LockedHTMLElement>,
    ) => void;
  }
  interface SidebarReorderContext extends UseSidebarReorderOptions {
    readonly draggedRow: RowTarget | undefined;
    readonly dropTarget: SidebarDropTarget | undefined;
    readonly reorderInFlightReference: LockedReferenceObject<boolean>;
    readonly setDraggedRow: (row: RowTarget | undefined) => void;
    readonly setDropTarget: (
      updater:
        | SidebarDropTarget
        | undefined
        | ((
            current: SidebarDropTarget | undefined,
          ) => SidebarDropTarget | undefined),
    ) => void;
  }
  interface SidebarRowMoveInput {
    readonly direction: number;
    readonly item: SidebarItem;
    readonly jump: boolean;
  }
  interface SidebarDropRowInput {
    readonly id: number | string;
    readonly placement: "before" | "after";
    readonly scope: RowScope;
  }
  interface SidebarDropOrderInput {
    readonly movedId: number | string;
    readonly order: readonly number[];
    readonly scope: RowScope;
  }
  interface SidebarMoveOrderInput {
    readonly id: number;
    readonly order: readonly number[];
    readonly scope: RowScope;
  }
  interface SidebarOrderedList {
    readonly id: number;
  }
}
