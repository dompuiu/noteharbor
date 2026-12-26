"use no memo";

import type { JSX } from "react";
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
        {properties.onModeChange && (
          <PickerModeToggle
            mode={properties.mode}
            onModeChange={properties.onModeChange}
          />
        )}
        <PickerCatalogRule catalogRule={properties.catalogRule} />
        <PickerNotice notice={properties.notice} />
        <PickerTable properties={properties} />
        <PickerActions properties={properties} />
      </>
    );
  };

export default ShowcaseNotePickerBody;
