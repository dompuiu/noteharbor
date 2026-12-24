import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import type useShowcaseActions from "../lib/use-showcase-actions";
import type useShowcaseDialogs from "../lib/use-showcase-dialogs";
import type useShowcaseDnd from "../lib/use-showcase-dnd";
import type useShowcaseNoteEditor from "../lib/use-showcase-note-editor";
import type useShowcasePreview from "../lib/use-showcase-preview";
import type useShowcaseView from "../lib/use-showcase-view";

type LayerDialogs = Readonly<
  Omit<ReturnType<typeof useShowcaseDialogs>, "otherShowcases">
> & {
  readonly otherShowcases: readonly DomainTypes.Showcase[];
};
type LayerNoteEditor = Readonly<
  Omit<ReturnType<typeof useShowcaseNoteEditor>, "noteEditorOverlayRef">
> & {
  readonly noteEditorOverlayRef: LockedReferenceObject<LockedHTMLElement | null>;
};

interface ShowcaseScreenLayersProperties {
  readonly actions: Readonly<ReturnType<typeof useShowcaseActions>>;
  readonly collections: readonly DomainTypes.Collection[];
  readonly confirmDialog: LockedReactNode;
  readonly confirmOpen: boolean;
  readonly dialogs: LayerDialogs;
  readonly dnd: Readonly<ReturnType<typeof useShowcaseDnd>>;
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly noteEditor: LayerNoteEditor;
  readonly preview: Readonly<ReturnType<typeof useShowcasePreview>>;
  readonly setShowShortcutsHelp: Dispatch<SetStateAction<boolean>>;
  readonly showcaseName: string;
  readonly showShortcutsHelp: boolean;
  readonly view: Readonly<ReturnType<typeof useShowcaseView>>;
}

export default interface ShowcaseScreenLayersTypes {
  readonly ShowcaseScreenLayersProperties: ShowcaseScreenLayersProperties;
}
