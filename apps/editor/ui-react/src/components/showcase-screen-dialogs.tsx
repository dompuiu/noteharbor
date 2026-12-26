"use no memo";

import type { JSX } from "react";
import type ShowcaseScreenDialogsTypes from "./showcase-screen-dialogs-types";
import showcaseScreenDialogsPartsModule from "./showcase-screen-dialogs-parts";

type ShowcaseScreenDialogsProperties =
  ShowcaseScreenDialogsTypes["ShowcaseScreenDialogsProperties"];

// The six forms a card or the rail can open. Each one closes itself on a
// Successful write; the screen keeps only which one is open.
const {
    ShowcaseAddDialogSlot,
    ShowcaseDuplicateDialogSlot,
    ShowcaseEditShellDialogSlot,
    ShowcaseMoveDialogSlot,
    ShowcaseNameDialogSlot,
    ShowcaseReplaceDialogSlot,
  } = showcaseScreenDialogsPartsModule,
  ShowcaseScreenDialogs = function ShowcaseScreenDialogs(
    properties: ShowcaseScreenDialogsProperties,
  ): JSX.Element {
    return (
      <>
        <ShowcaseAddDialogSlot properties={properties} />
        <ShowcaseReplaceDialogSlot properties={properties} />
        <ShowcaseDuplicateDialogSlot properties={properties} />
        <ShowcaseNameDialogSlot properties={properties} />
        <ShowcaseMoveDialogSlot properties={properties} />
        <ShowcaseEditShellDialogSlot properties={properties} />
      </>
    );
  };

export default ShowcaseScreenDialogs;
