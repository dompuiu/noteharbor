/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types -- Stage properties compose canvas handlers and reactive grid properties. */
import type { ComponentProps } from "solid-js";
import showcaseStageGridCallbacksModule from "./use-showcase-stage-grid-callbacks";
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

const { useLatestStageHandlers, useStageGridCallbacks } =
    showcaseStageGridCallbacksModule,
  useStageGridProperties = function useStageGridProperties(
    properties: Readonly<ShowcaseScreenStageProperties>,
  ): GridProperties {
    const callbacks = useStageGridCallbacks(properties);
    return {
      ...callbacks,
      get canDuplicate(): boolean {
        return properties.dialogs.otherShowcases.length > 0;
      },
      get catalogLayout(): NonNullable<GridProperties["catalogLayout"]> {
        return properties.catalogLayout;
      },
      get photoSize(): NonNullable<GridProperties["photoSize"]> {
        return properties.photoSize;
      },
      get reorderEnabled(): boolean {
        return !properties.view.filterActive;
      },
    };
  },
  useStageCanvasHandlers = function useStageCanvasHandlers(
    properties: Readonly<ShowcaseScreenStageProperties>,
  ): CanvasHandlers {
    const reference = useLatestStageHandlers(properties);
    return {
      onMoveCategory: (node, direction): void => {
        void reference.current?.actions.handleMoveCategory(node, direction);
      },
      onNavigate: (targetIndex): void => {
        reference.current?.view.navigateTo(targetIndex);
      },
      onOpenAddCategory: (): void => {
        reference.current?.dialogs.openAddCategory();
      },
      onRename: (node): void => {
        reference.current?.dialogs.openRename(node);
      },
      onShowAllCards: (): void => {
        properties.setCardFilter("all");
      },
    };
  },
  useShowcaseStageProperties = function useShowcaseStageProperties(
    properties: Readonly<ShowcaseScreenStageProperties>,
  ): Readonly<{
    readonly canvasHandlers: CanvasHandlers;
    readonly gridProperties: GridProperties;
  }> {
    const gridProperties = useStageGridProperties(properties),
      canvasHandlers = useStageCanvasHandlers(properties);
    return { canvasHandlers, gridProperties };
  },
  useShowcaseStagePropertiesModule = {
    useShowcaseStageProperties,
  };

export default useShowcaseStagePropertiesModule;
