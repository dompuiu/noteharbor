/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style -- Sibling preview popover maps the shared image popover onto the tray's sibling preview queue. */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import ImagePopover from "./image-popover";
import type ShowcaseSiblingTrayTypes from "./showcase-sibling-tray-types";
import showcaseTrayNoteCardModule from "./showcase-tray-note-card";

type SiblingTrayModel = ShowcaseSiblingTrayTypes["SiblingTrayModel"];
type SiblingPreviewItem = ShowcaseSiblingTrayTypes["SiblingPreviewItem"];

interface SiblingPreviewPopoverProperties {
  readonly model: SiblingTrayModel;
}

const { collectionName: collectionNameSolid } = showcaseTrayNoteCardModule,
  previewAvailableSidesSolid = function previewAvailableSidesSolid(
    model: SiblingTrayModel,
    item: SiblingPreviewItem,
  ): readonly string[] {
    return model.resources.previewItems
      .filter((candidate) => candidate.nodeId === item.nodeId)
      .map((candidate) => candidate.kind);
  },
  previewCollectionNameSolid = function previewCollectionNameSolid(
    model: SiblingTrayModel,
    item: SiblingPreviewItem,
  ): string {
    return collectionNameSolid(
      model.properties.collections,
      item.note.collection_id,
    );
  },
  SiblingPreviewPopover = function SiblingPreviewPopover(
    properties: SiblingPreviewPopoverProperties,
  ): JSX.Element {
    return (
      <Show when={properties.model.preview.previewItem}>
        {(item) => (
          <ImagePopover
            alt={item().alt}
            availableSides={previewAvailableSidesSolid(
              properties.model,
              item(),
            )}
            canGoNext={properties.model.resources.previewItems.length > 1}
            canGoPrevious={properties.model.resources.previewItems.length > 1}
            collectionName={previewCollectionNameSolid(
              properties.model,
              item(),
            )}
            counterPosition={(properties.model.preview.previewIndex ?? 0) + 1}
            counterTotal={properties.model.resources.previewItems.length}
            noteKey={item().noteId}
            noteLabel={item().noteLabel}
            onClose={properties.model.preview.closePreview}
            onJump={properties.model.preview.jumpPreview}
            onNext={(): void => {
              properties.model.preview.stepPreview(1);
            }}
            onPrevious={(): void => {
              properties.model.preview.stepPreview(-1);
            }}
            onSelectSide={properties.model.preview.selectPreviewSide}
            placeholderText=""
            side={item().kind}
            src={item().src}
            thumb={item().thumb}
          />
        )}
      </Show>
    );
  };

export default SiblingPreviewPopover;
