import { useMemo, useRef } from "react";
import type DomainTypes from "../types/domain";
import noteViewModule from "./note-view";
import tableColumnsModule from "./table-columns";
// oxfmt-ignore
import tableSlideshowViewModule, { type PendingSlideshowLanding, type UseTableSlideshowOptions } from "./table-slideshow-view";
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
  { applyNoteView } = noteViewModule,
  { dataColumns } = tableColumnsModule,
  { resolveSlideshowContextParameters } = tableSlideshowViewModule,
  // oxlint-disable-next-line eslint/max-lines-per-function -- small hook
  useSlideshowContextNotes = function useSlideshowContextNotes(
    options: UseTableSlideshowOptions,
  ): readonly DomainTypes.Note[] | undefined {
    const { currentRoute, notes } = options,
      context = useMemo(
        () => resolveSlideshowContextParameters(currentRoute),
        [currentRoute],
      );

    return useMemo(() => {
      if (!context) {
        // oxlint-disable-next-line unicorn/no-useless-undefined -- explicit undefined matches return type
        return undefined;
      }
      return applyNoteView(notes, {
        conditions: context.conditions,
        searchColumns: dataColumns,
        sortDirection: context.sortDirection,
        sortKey: context.sortKey,
      });
    }, [context, notes]);
  },
  useTableSlideshow = function useTableSlideshow(
    options: UseTableSlideshowOptions,
  ): TableSlideshowHandle {
    const pendingSlideshowLandingReference = useRef<
        PendingSlideshowLanding | undefined
      >(undefined),
      slideshowContextNotes = useSlideshowContextNotes(options),
      model = createSlideshowModel(options, slideshowContextNotes);

    useSlideshowRouteSync(options, model, pendingSlideshowLandingReference);
    return {
      ...assembleHandle(model),
      pendingSlideshowLandingRef: pendingSlideshowLandingReference,
    };
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { PendingSlideshowLanding } from "./table-slideshow-view";

export default useTableSlideshow;
