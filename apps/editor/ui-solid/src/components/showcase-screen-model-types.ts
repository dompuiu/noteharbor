/* oxlint-disable eslint/capitalized-comments, eslint/sort-imports, unicorn-js/no-adjacent-block-comments -- The showcase-screen-model-types module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import type { Setter } from "solid-js";
import type DomainTypes from "../types/domain";
import type ShowcaseScreenStageTypes from "./showcase-screen-stage-types";
import type UiTypes from "../types/ui";
import type collectionsModule from "../lib/collections";
import type confirmDialogModule from "./confirm-dialog";
import type showcasesModule from "../lib/showcases";
import type { useNavigate } from "@solidjs/router";
import type useShowcaseActions from "../lib/showcase-actions-model";
import type useShowcaseDialogs from "../lib/use-showcase-dialogs";
import type useShowcaseDnd from "../lib/use-showcase-dnd";
import type useShowcaseNameField from "../lib/showcase-name-field-model";
/* jscpd:ignore-start */
import type useShowcaseNoteEditor from "../lib/showcase-note-editor-model";
import type useShowcasePreview from "../lib/use-showcase-preview";
import type useShowcaseShortcuts from "../lib/use-showcase-shortcuts";
import type useShowcaseTree from "../lib/use-showcase-tree";
import type useShowcaseView from "../lib/use-showcase-view";

type StageProperties =
  ShowcaseScreenStageTypes["ShowcaseScreenStageProperties"];
type ShowcasesContext = ReturnType<typeof showcasesModule.useShowcases>;
type ConfirmationApi = ReturnType<typeof confirmDialogModule.useConfirmation>;

interface ScreenLibraries {
  readonly collections: ReturnType<
    typeof collectionsModule.useCollections
  >["collections"];
  readonly confirm: ConfirmationApi["confirm"];
  readonly confirmOpen: ConfirmationApi["isOpen"];
  readonly deleteShowcase: ShowcasesContext["deleteShowcase"];
  readonly dialog: ConfirmationApi["dialog"];
  readonly refreshShowcases: ShowcasesContext["refreshShowcases"];
  readonly renameShowcase: ShowcasesContext["renameShowcase"];
  readonly showcases: ShowcasesContext["showcases"];
  readonly toastHost: UiTypes.ToastHandle | undefined;
}

interface ScreenIdentity {
  readonly navigate: ReturnType<typeof useNavigate>;
  readonly showcase: DomainTypes.Showcase | undefined;
  readonly showcaseId: number;
  readonly showcaseName: string;
}

interface ScreenLayout {
  readonly cardFilter: StageProperties["cardFilter"];
  readonly catalogLayout: StageProperties["catalogLayout"];
  readonly photoSize: StageProperties["photoSize"];
  readonly sectionReference: LockedReferenceObject<LockedHTMLElement | null>;
  readonly setCardFilter: StageProperties["setCardFilter"];
  readonly setCatalogLayout: StageProperties["setCatalogLayout"];
  readonly setPhotoSize: StageProperties["setPhotoSize"];
  readonly setShowShortcutsHelp: Setter<boolean>;
  /* jscpd:ignore-end */
  readonly showShortcutsHelp: boolean;
}

interface ScreenDeleteState {
  readonly deleting: boolean;
  /* jscpd:ignore-start */
  readonly setDeleting: Setter<boolean>;
}

type ScreenName = Readonly<
  Omit<
    ReturnType<typeof useShowcaseNameField>,
    "nameFieldRef" | "nameTitleButtonRef"
  >
> & {
  readonly nameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly nameTitleButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
};
type ScreenTree = Readonly<
  Omit<ReturnType<typeof useShowcaseTree>, "nodesRef">
> & {
  readonly nodesRef: LockedReferenceObject<readonly DomainTypes.ShowcaseNode[]>;
};
type ScreenView = Readonly<ReturnType<typeof useShowcaseView>>;
type ScreenDialogs = Readonly<
  Omit<ReturnType<typeof useShowcaseDialogs>, "otherShowcases">
> & {
  readonly otherShowcases: readonly DomainTypes.Showcase[];
};

interface ScreenBase {
  readonly deleteState: ScreenDeleteState;
  readonly dialogs: ScreenDialogs;
  readonly identity: ScreenIdentity;
  readonly layout: ScreenLayout;
  readonly libraries: ScreenLibraries;
  readonly name: ScreenName;
  readonly tree: ScreenTree;
  readonly view: ScreenView;
}

type ScreenActions = Readonly<ReturnType<typeof useShowcaseActions>>;
type ScreenPreview = Readonly<ReturnType<typeof useShowcasePreview>>;
type ScreenNoteEditor = Readonly<
  Omit<ReturnType<typeof useShowcaseNoteEditor>, "noteEditorOverlayRef">
> & {
  readonly noteEditorOverlayRef: LockedReferenceObject<LockedHTMLElement | null>;
};
type ScreenDnd = Readonly<ReturnType<typeof useShowcaseDnd>>;

interface ShowcaseScreenModel {
  readonly actions: ScreenActions;
  readonly base: ScreenBase;
  readonly dnd: ScreenDnd;
  readonly focusCardAt: ReturnType<typeof useShowcaseShortcuts>["focusCardAt"];
  readonly handleDelete: () => Promise<void>;
  readonly noteEditor: ScreenNoteEditor;
  readonly preview: ScreenPreview;
}

export default interface ShowcaseScreenModelTypes {
  readonly ScreenLibraries: ScreenLibraries;
  readonly ScreenIdentity: ScreenIdentity;
  readonly ScreenLayout: ScreenLayout;
  readonly ScreenDeleteState: ScreenDeleteState;
  readonly ScreenName: ScreenName;
  readonly ScreenTree: ScreenTree;
  readonly ScreenView: ScreenView;
  readonly ScreenDialogs: ScreenDialogs;
  readonly ScreenBase: ScreenBase;
  readonly ScreenActions: ScreenActions;
  readonly ScreenPreview: ScreenPreview;
  readonly ScreenNoteEditor: ScreenNoteEditor;
  readonly ScreenDnd: ScreenDnd;
  readonly ShowcaseScreenModel: ShowcaseScreenModel;
}
/* jscpd:ignore-end */
