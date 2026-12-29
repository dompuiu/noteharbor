/* oxlint-disable eslint/capitalized-comments, eslint/sort-imports, unicorn-js/no-adjacent-block-comments -- The showcase-screen-stage-types module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import type { Setter } from "solid-js";
import type { CardFilter } from "../lib/showcase-screen";
import type DomainTypes from "../types/domain";
import type { CatalogLayout } from "../lib/catalog-layout";
import type { PhotoSize } from "../lib/photo-size";
import type useShowcaseActions from "../lib/showcase-actions-model";
import type useShowcaseDialogs from "../lib/use-showcase-dialogs";
import type useShowcaseDnd from "../lib/use-showcase-dnd";
import type useShowcaseNameField from "../lib/showcase-name-field-model";
import type useShowcaseNoteEditor from "../lib/showcase-note-editor-model";
import type useShowcasePreview from "../lib/use-showcase-preview";
import type useShowcaseTree from "../lib/use-showcase-tree";
/* jscpd:ignore-start */
import type useShowcaseView from "../lib/use-showcase-view";

type StageDialogs = Readonly<
  Omit<ReturnType<typeof useShowcaseDialogs>, "otherShowcases">
> & {
  readonly otherShowcases: readonly DomainTypes.Showcase[];
};
type StageName = Readonly<
  Omit<
    ReturnType<typeof useShowcaseNameField>,
    "nameFieldRef" | "nameTitleButtonRef"
  >
> & {
  readonly nameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly nameTitleButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
};
type StageNoteEditor = Readonly<
  Omit<ReturnType<typeof useShowcaseNoteEditor>, "noteEditorOverlayRef">
> & {
  readonly noteEditorOverlayRef: LockedReferenceObject<LockedHTMLElement | null>;
};
type StageTree = Readonly<
  Omit<ReturnType<typeof useShowcaseTree>, "nodesRef">
> & {
  readonly nodesRef: LockedReferenceObject<readonly DomainTypes.ShowcaseNode[]>;
};

interface ShowcaseScreenStageProperties {
  readonly actions: Readonly<ReturnType<typeof useShowcaseActions>>;
  readonly cardFilter: CardFilter;
  readonly catalogLayout: CatalogLayout;
  readonly deleting: boolean;
  readonly dialogs: StageDialogs;
  readonly dnd: Readonly<ReturnType<typeof useShowcaseDnd>>;
  readonly focusCardAt: (cardIndex: number) => void;
  readonly handleDelete: () => Promise<void>;
  readonly loading: boolean;
  readonly loadError: string;
  readonly name: StageName;
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly noteEditor: StageNoteEditor;
  readonly photoSize: PhotoSize;
  readonly preview: Readonly<ReturnType<typeof useShowcasePreview>>;
  readonly setCardFilter: Setter<CardFilter>;
  /* jscpd:ignore-end */
  readonly setCatalogLayout: Setter<CatalogLayout>;
  readonly setPhotoSize: Setter<PhotoSize>;
  readonly showcase: DomainTypes.Showcase | undefined;
  readonly showcaseName: string;
  readonly tree: StageTree;
  readonly view: Readonly<ReturnType<typeof useShowcaseView>>;
}

export default interface ShowcaseScreenStageTypes {
  readonly ShowcaseScreenStageProperties: ShowcaseScreenStageProperties;
}
