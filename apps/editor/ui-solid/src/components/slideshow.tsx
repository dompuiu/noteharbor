/* oxlint-disable eslint/arrow-body-style, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-ternary, eslint/object-shorthand, eslint/sort-imports, import/no-named-as-default, import/no-named-export, typescript/consistent-return, typescript/no-unnecessary-condition, typescript/no-unsafe-type-assertion, typescript/non-nullable-type-assertion-style, typescript/prefer-readonly-parameter-types, typescript/strict-boolean-expressions, unicorn-js/consistent-arrow-return-style -- Slideshow model composes navigation, focus, preload, keys, and action handlers for one room. */
import { Show, createEffect, createMemo, untrack } from "solid-js";
import type { JSX } from "@solidjs/web";
import SlideshowPanel, {
  type SlideshowModel,
  type SlideshowProperties,
  SlideshowPreviewSlot,
} from "./slideshow-parts";
import toastModule from "./toast";
import imagePreloadModule from "../lib/image-preload";
import PERCENT_SCALE from "../lib/percent";
import slideshowDisplayModule from "../lib/slideshow-display";
import slideshowFocusModule from "../lib/slideshow-focus";
import slideshowPreviewModule from "../lib/slideshow-preview";
import useSlideshowFoundationModule from "../lib/use-slideshow-foundation";
import useSlideshowKeys from "../lib/use-slideshow-keys";

type SlideshowKeyOptions = Parameters<
  typeof useSlideshowKeys
>[0] extends () => infer Result
  ? Result
  : never;

const { useToastHost } = toastModule,
  {
    findPreviewIndex,
    getNeighbourNote,
    getNeighbouringSlides,
    getNeighbouringThumbs,
    getNoteAnnouncement,
    getPreviewSequence,
    getSlideshowTitle,
    getWalkProgressCopy,
    resolveNoteCollectionName,
  } = slideshowPreviewModule,
  { neighbouringImageSources, useImagePreload } = imagePreloadModule,
  {
    buildSlideshowDisplayState,
    createSlideshowActions,
    itemAt,
    resolvePreviewItems,
  } = slideshowDisplayModule,
  { syncSlideshowFocus } = slideshowFocusModule,
  { useSlideshowFoundation, useSlideshowPacedMoves } =
    useSlideshowFoundationModule,
  slideshowKeyOptions = function slideshowKeyOptions(
    properties: SlideshowProperties,
    model: {
      readonly actions: SlideshowModel["actions"];
      readonly foundation: SlideshowModel["foundation"];
      readonly navigation: SlideshowModel["navigation"];
      readonly paced: SlideshowModel["paced"];
      readonly previewData: SlideshowModel["previewData"];
    },
  ): SlideshowKeyOptions {
    return {
      cancelMove: model.paced.cancelRoomMove,
      currentIndex: properties.currentIndex,
      enabled: !(properties.keyboardDisabled ?? false),
      failedPlateSources: model.foundation.failedPlateSources,
      move: model.actions.moveSlideshow,
      note: model.navigation.note,
      notesLength: properties.notes.length,
      onAdd: properties.onAdd,
      onChangeIndex: properties.onChangeIndex,
      onClose: properties.onClose,
      onEdit: properties.onEdit,
      onOpenPreview: properties.onOpenPreview,
      previewItems: model.previewData.items,
      previewOpen: Boolean(properties.previewKind),
      readOnly: properties.readOnly ?? false,
      screenRef: model.foundation.screenRef,
    };
  },
  Slideshow = function Slideshow(properties: SlideshowProperties): JSX.Element {
    const foundation = useSlideshowFoundation(
        untrack(() => properties.previewKind),
        useToastHost(),
      ),
      paced = useSlideshowPacedMoves(),
      navigation = createMemo(() => {
        const { notes } = properties,
          index = properties.currentIndex,
          note = notes[index];
        return {
          nextNote: getNeighbourNote(notes, index, 1),
          note: note,
          noteCollectionName: resolveNoteCollectionName(
            note,
            properties.collectionNames,
            properties.collectionName ?? "Notes",
          ),
          previousNote: getNeighbourNote(notes, index, -1),
        };
      }),
      display = createMemo(() => {
        const current = navigation().note;
        return {
          announcement: getNoteAnnouncement(
            current,
            properties.currentIndex,
            properties.notes.length,
          ),
          progressPercent:
            ((properties.currentIndex + 1) / properties.notes.length) *
            PERCENT_SCALE,
          title: getSlideshowTitle(current),
          walkingCopy: getWalkProgressCopy(properties.notes.length),
        };
      }),
      previewData = createMemo(() => {
        const current = navigation().note,
          sequence = getPreviewSequence(
            properties.notes,
            properties.previewKind,
          ),
          index = findPreviewIndex(sequence, current, properties.previewKind),
          item = itemAt(sequence, index),
          items = resolvePreviewItems(current, properties.notes.length);
        return {
          displayState: buildSlideshowDisplayState(index, item),
          index,
          item,
          items,
          sequence,
          total: sequence.length,
        };
      }),
      actions = createMemo(() => {
        const current = navigation().note;
        if (!current) {
          return;
        }
        return createSlideshowActions({
          cancelPreviewMove: paced.cancelPreviewMove,
          currentIndex: properties.currentIndex,
          note: current,
          notesLength: properties.notes.length,
          onChangeIndex: properties.onChangeIndex,
          onClosePreview: properties.onClosePreview,
          onCopy: properties.onCopy,
          requestRoomMove: paced.requestRoomMove,
          shellToastRef: foundation.shellToastRef,
        });
      }),
      model: SlideshowModel = {
        get actions(): SlideshowModel["actions"] {
          return actions() as SlideshowModel["actions"];
        },
        get display() {
          return display();
        },
        foundation,
        get navigation() {
          return navigation();
        },
        paced,
        get previewData() {
          return previewData();
        },
        properties,
      },
      keyOptions = function keyOptions(): SlideshowKeyOptions {
        return slideshowKeyOptions(properties, model);
      };

    useImagePreload(
      () => getNeighbouringThumbs(properties.notes, properties.currentIndex),
      { cache: "thumbnail" },
    );
    // Warm the neighbouring full images so a step finds them in the browser
    // Cache instead of starting a scan request.
    useImagePreload(
      () => getNeighbouringSlides(properties.notes, properties.currentIndex),
      { decode: true, delay: 120, priority: "low" },
    );
    useImagePreload(
      () =>
        neighbouringImageSources(previewData().sequence, previewData().index),
      { decode: true, delay: 250, priority: "low" },
    );

    createEffect(
      () => {
        return {
          keyboardDisabled: properties.keyboardDisabled ?? false,
          previewKind: properties.previewKind,
        };
      },
      (current) => {
        syncSlideshowFocus({
          keyboardDisabled: current.keyboardDisabled,
          previewKind: current.previewKind,
          previewOpenRef: foundation.previewOpenRef,
          previewTriggerRef: foundation.previewTriggerRef,
          screenRef: foundation.screenRef,
        });
      },
    );

    useSlideshowKeys(keyOptions);

    return (
      <Show when={properties.notes.length > 0 && navigation().note}>
        <section
          aria-label={display().title}
          aria-modal={previewData().displayState.resolvedAriaModal}
          class="slideshow-screen slideshow-screen--overlay"
          data-note-id={navigation().note.id}
          inert={properties.keyboardDisabled ? true : undefined}
          ref={(element: LockedHTMLElement | null): void => {
            foundation.screenRef.current = element;
          }}
          role="dialog"
          tabindex={-1}
        >
          <span aria-live="polite" class="slideshow-announcer">
            {display().announcement}
          </span>
          <SlideshowPreviewSlot model={model} />
          <SlideshowPanel model={model} />
        </section>
      </Show>
    );
  };

export default Slideshow;
