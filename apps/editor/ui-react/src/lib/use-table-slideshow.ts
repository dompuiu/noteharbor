import type {
  PendingSlideshowLanding,
  UseTableSlideshowOptions,
} from "./table-slideshow-view";
import { useRef } from "react";
import useTableSlideshowHelpersModule from "./use-table-slideshow-helpers";

type TableSlideshowHandle = ReturnType<
  typeof useTableSlideshowHelpersModule.assembleHandle
> & {
  readonly pendingSlideshowLandingRef: LockedReferenceObject<
    PendingSlideshowLanding | undefined
  >;
};

const { assembleHandle, createSlideshowModel, useSlideshowRouteSync } =
    useTableSlideshowHelpersModule,
  useTableSlideshow = function useTableSlideshow(
    options: UseTableSlideshowOptions,
  ): TableSlideshowHandle {
    const pendingSlideshowLandingReference = useRef<
        PendingSlideshowLanding | undefined
      >(undefined),
      model = createSlideshowModel(options);

    useSlideshowRouteSync(options, model, pendingSlideshowLandingReference);
    return {
      ...assembleHandle(model),
      pendingSlideshowLandingRef: pendingSlideshowLandingReference,
    };
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { PendingSlideshowLanding } from "./table-slideshow-view";

export default useTableSlideshow;
