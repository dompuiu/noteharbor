/* oxlint-disable eslint/capitalized-comments, unicorn-js/no-adjacent-block-comments -- The showcase-screen-dialogs module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
import type { JSX } from "@solidjs/web";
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
/* jscpd:ignore-end */
