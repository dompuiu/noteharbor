/* oxlint-disable eslint/capitalized-comments, eslint/sort-imports, unicorn-js/no-adjacent-block-comments -- The showcase-screen-layers-types module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import type { Setter } from "solid-js";
import type DomainTypes from "../types/domain";
import type useShowcaseActions from "../lib/showcase-actions-model";
import type useShowcaseDialogs from "../lib/use-showcase-dialogs";
import type useShowcaseDnd from "../lib/use-showcase-dnd";
/* jscpd:ignore-start */
import type useShowcaseNoteEditor from "../lib/showcase-note-editor-model";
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
  readonly confirmDialog: ReadonlyContent;
  /* jscpd:ignore-end */
  readonly confirmOpen: boolean;
  readonly dialogs: LayerDialogs;
  readonly dnd: Readonly<ReturnType<typeof useShowcaseDnd>>;
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly noteEditor: LayerNoteEditor;
  readonly preview: Readonly<ReturnType<typeof useShowcasePreview>>;
  readonly setShowShortcutsHelp: Setter<boolean>;
  readonly showcaseName: string;
  readonly showShortcutsHelp: boolean;
  readonly view: Readonly<ReturnType<typeof useShowcaseView>>;
}

export default interface ShowcaseScreenLayersTypes {
  readonly ShowcaseScreenLayersProperties: ShowcaseScreenLayersProperties;
}
