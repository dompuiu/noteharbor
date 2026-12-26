import { type ComponentProps, useMemo } from "react";
import showcaseStageGridCallbacksModule, {
  type GridCallbacks,
} from "./use-showcase-stage-grid-callbacks";
import type ShowcaseCanvas from "./showcase-canvas";
import type ShowcaseScreenStageTypes from "./showcase-screen-stage-types";

type ShowcaseScreenStageProperties =
  ShowcaseScreenStageTypes["ShowcaseScreenStageProperties"];
type CanvasProperties = ComponentProps<typeof ShowcaseCanvas>;
type GridProperties = CanvasProperties["gridProps"];
type CanvasHandlers = Pick<
  CanvasProperties,
  | "onMoveCategory"
  | "onNavigate"
  | "onOpenAddCategory"
  | "onRename"
  | "onShowAllCards"
>;
type StageReference = LockedReferenceObject<ShowcaseScreenStageProperties>;
type CanvasNav = Pick<
  CanvasHandlers,
  "onMoveCategory" | "onNavigate" | "onOpenAddCategory"
>;
type CanvasView = Pick<CanvasHandlers, "onRename" | "onShowAllCards">;

interface GridPropertiesInput {
  readonly callbacks: GridCallbacks;
  readonly canDuplicate: boolean;
  readonly catalogLayout: NonNullable<GridProperties["catalogLayout"]>;
  readonly isReorderEnabled: boolean;
  readonly photoSize: NonNullable<GridProperties["photoSize"]>;
}

const { useLatestStageProperties, useStageGridCallbacks } =
    showcaseStageGridCallbacksModule,
  createGridProperties = function createGridProperties(
    input: Readonly<GridPropertiesInput>,
  ): GridProperties {
    return {
      ...input.callbacks,
      canDuplicate: input.canDuplicate,
      catalogLayout: input.catalogLayout,
      photoSize: input.photoSize,
      reorderEnabled: input.isReorderEnabled,
    };
  },
  useCanvasNav = function useCanvasNav(reference: StageReference): CanvasNav {
    return useMemo(() => {
      const returnValue: CanvasNav = {
        onMoveCategory: (node, direction): void => {
          void reference.current.actions.handleMoveCategory(node, direction);
        },
        onNavigate: (targetIndex): void => {
          reference.current.view.navigateTo(targetIndex);
        },
        onOpenAddCategory: (): void => {
          reference.current.dialogs.openAddCategory();
        },
      };
      return returnValue;
    }, [reference]);
  },
  useCanvasView = function useCanvasView(
    reference: StageReference,
  ): CanvasView {
    return useMemo(() => {
      const returnValue: CanvasView = {
        onRename: (node): void => {
          reference.current.dialogs.openRename(node);
        },
        onShowAllCards: (): void => {
          reference.current.setCardFilter("all");
        },
      };
      return returnValue;
    }, [reference]);
  },
  useStageGridProperties = function useStageGridProperties(
    properties: Readonly<ShowcaseScreenStageProperties>,
  ): GridProperties {
    const callbacks = useStageGridCallbacks(properties),
      canDuplicate = properties.dialogs.otherShowcases.length > 0,
      { catalogLayout, photoSize } = properties,
      isReorderEnabled = !properties.view.filterActive;
    return useMemo(() => {
      const returnValue = createGridProperties({
        callbacks,
        canDuplicate,
        catalogLayout,
        isReorderEnabled,
        photoSize,
      });
      return returnValue;
    }, [callbacks, canDuplicate, catalogLayout, isReorderEnabled, photoSize]);
  },
  useStageCanvasHandlers = function useStageCanvasHandlers(
    properties: Readonly<ShowcaseScreenStageProperties>,
  ): CanvasHandlers {
    const reference = useLatestStageProperties(properties),
      navigate = useCanvasNav(reference),
      view = useCanvasView(reference),
      handlers = useMemo(() => {
        const returnValue: CanvasHandlers = { ...navigate, ...view };
        return returnValue;
      }, [navigate, view]);
    return handlers;
  },
  useShowcaseStageProperties = function useShowcaseStageProperties(
    properties: Readonly<ShowcaseScreenStageProperties>,
  ): {
    readonly canvasHandlers: CanvasHandlers;
    readonly gridProperties: GridProperties;
  } {
    const gridProperties = useStageGridProperties(properties),
      canvasHandlers = useStageCanvasHandlers(properties);
    return useMemo(() => {
      const returnValue = { canvasHandlers, gridProperties };
      return returnValue;
    }, [canvasHandlers, gridProperties]);
  },
  useShowcaseStagePropertiesModule = {
    useShowcaseStageProperties,
  };

export default useShowcaseStagePropertiesModule;
