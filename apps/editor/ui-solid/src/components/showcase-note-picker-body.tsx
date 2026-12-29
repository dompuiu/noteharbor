/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style -- Picker body lays out the toolbar, mode switch, notices, table and actions in order. */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type ShowcaseNotePickerBodyTypes from "./showcase-note-picker-body-types";
import showcaseNotePickerBodyPartsModule from "./showcase-note-picker-body-parts";

type ShowcaseNotePickerBodyProperties =
  ShowcaseNotePickerBodyTypes["ShowcaseNotePickerBodyProperties"];

const {
    PickerActions,
    PickerCatalogRule,
    PickerFilterToolbar,
    PickerModeToggle,
    PickerNotice,
    PickerTable,
  } = showcaseNotePickerBodyPartsModule,
  ShowcaseNotePickerBody = function ShowcaseNotePickerBody(
    properties: ShowcaseNotePickerBodyProperties,
  ): JSX.Element {
    return (
      <>
        <PickerFilterToolbar properties={properties} />
        <Show when={properties.onModeChange}>
          {(onModeChange) => (
            <PickerModeToggle
              mode={properties.mode}
              onModeChange={onModeChange()}
            />
          )}
        </Show>
        <PickerCatalogRule catalogRule={properties.catalogRule} />
        <PickerNotice notice={properties.notice} />
        <PickerTable properties={properties} />
        <PickerActions properties={properties} />
      </>
    );
  };

export default ShowcaseNotePickerBody;
