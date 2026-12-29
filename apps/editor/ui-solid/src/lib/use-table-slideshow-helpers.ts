/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types -- Table slideshow helpers build the model, sync its route, and assemble its handle. */
import type { UseTableSlideshowOptions } from "./table-slideshow-view";
import type tableSlideshowViewModule from "./table-slideshow-view";
import tableSlideshowActionsModule from "./use-table-slideshow-actions";
import tableSlideshowRouteModule from "./use-table-slideshow-route";

type SlideshowView = ReturnType<
  typeof tableSlideshowViewModule.deriveSlideshowView
>;

type SlideshowContextNotes = ReturnType<
  typeof tableSlideshowViewModule.buildSlideshowContextNotes
>;

interface SlideshowModel {
  readonly actions: ReturnType<
    typeof tableSlideshowActionsModule.createActions
  >;
  readonly navigation: ReturnType<
    typeof tableSlideshowRouteModule.createNavigation
  >;
  readonly sync: {
    readonly slideshowBaseNotes: SlideshowView["slideshowBaseNotes"];
    readonly slideshowContextNotes: SlideshowContextNotes;
  };
  readonly view: SlideshowView;
}

const { createActions } = tableSlideshowActionsModule,
  { createNavigation, createSlideshowView } = tableSlideshowRouteModule,
  createSlideshowModel = function createSlideshowModel(
    options: UseTableSlideshowOptions,
    slideshowContextNotes: SlideshowContextNotes,
  ): SlideshowModel {
    const view = createSlideshowView(options, slideshowContextNotes),
      navigation = createNavigation(options);
    return {
      actions: createActions({ navigation, options, view }),
      navigation,
      sync: {
        get slideshowBaseNotes(): SlideshowView["slideshowBaseNotes"] {
          return view.slideshowBaseNotes;
        },
        slideshowContextNotes,
      },
      view,
    };
  },
  useTableSlideshowHelpersModule = {
    createSlideshowModel,
  };

export default useTableSlideshowHelpersModule;
