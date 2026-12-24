import type { Dispatch, SetStateAction } from "react";
import type { CardFilter } from "../lib/showcase-screen";
import type DomainTypes from "../types/domain";
import type catalogLayoutModule from "../lib/catalog-layout";
import type photoSizeModule from "../lib/photo-size";
import type useShowcaseActions from "../lib/use-showcase-actions";
import type useShowcaseDialogs from "../lib/use-showcase-dialogs";
import type useShowcaseDnd from "../lib/use-showcase-dnd";
import type useShowcaseNameField from "../lib/use-showcase-name-field";
import type useShowcaseNoteEditor from "../lib/use-showcase-note-editor";
import type useShowcasePreview from "../lib/use-showcase-preview";
import type useShowcaseTree from "../lib/use-showcase-tree";
import type useShowcaseView from "../lib/use-showcase-view";

type CatalogLayout = ReturnType<typeof catalogLayoutModule.useCatalogLayout>[0];
type PhotoSize = ReturnType<typeof photoSizeModule.usePhotoSize>[0];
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
  readonly setCardFilter: Dispatch<SetStateAction<CardFilter>>;
  readonly setCatalogLayout: Dispatch<SetStateAction<CatalogLayout>>;
  readonly setPhotoSize: Dispatch<SetStateAction<PhotoSize>>;
  readonly showcase: DomainTypes.Showcase | undefined;
  readonly showcaseName: string;
  readonly tree: StageTree;
  readonly view: Readonly<ReturnType<typeof useShowcaseView>>;
}

export default interface ShowcaseScreenStageTypes {
  readonly ShowcaseScreenStageProperties: ShowcaseScreenStageProperties;
}
