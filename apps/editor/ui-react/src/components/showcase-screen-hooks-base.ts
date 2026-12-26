"use no memo";

import { useNavigate, useParams } from "react-router-dom";
import { useRef, useState } from "react";
import type { CardFilter } from "../lib/showcase-screen";
import type ShowcaseScreenModelTypes from "./showcase-screen-model-types";
import catalogLayoutModule from "../lib/catalog-layout";
import collectionsModule from "../lib/collections";
import confirmDialogModule from "./confirm-dialog";
import photoSizeModule from "../lib/photo-size";
import showcasesModule from "../lib/showcases";
import toastModule from "./toast";
import useShowcaseDialogs from "../lib/use-showcase-dialogs";
import useShowcaseNameField from "../lib/use-showcase-name-field";
import useShowcaseTree from "../lib/use-showcase-tree";
import useShowcaseView from "../lib/use-showcase-view";

type ScreenIdentity = ShowcaseScreenModelTypes["ScreenIdentity"];
type ScreenLibraries = ShowcaseScreenModelTypes["ScreenLibraries"];
type ScreenLayout = ShowcaseScreenModelTypes["ScreenLayout"];
type ScreenDeleteState = ShowcaseScreenModelTypes["ScreenDeleteState"];
type ScreenTree = ShowcaseScreenModelTypes["ScreenTree"];
type ScreenName = ShowcaseScreenModelTypes["ScreenName"];
type ScreenView = ShowcaseScreenModelTypes["ScreenView"];
type ScreenDialogs = ShowcaseScreenModelTypes["ScreenDialogs"];
type ScreenBase = ShowcaseScreenModelTypes["ScreenBase"];

interface ViewStateOptions {
  readonly identity: ScreenIdentity;
  readonly layout: ScreenLayout;
  readonly tree: ScreenTree;
}

interface DialogsStateOptions extends ViewStateOptions {
  readonly libraries: ScreenLibraries;
}
interface CoreState {
  readonly deleteState: ScreenDeleteState;
  readonly layout: ScreenLayout;
  readonly name: ScreenName;
  readonly tree: ScreenTree;
}

const { useCatalogLayout } = catalogLayoutModule,
  { useCollections } = collectionsModule,
  { useConfirmation } = confirmDialogModule,
  { usePhotoSize } = photoSizeModule,
  { useShowcases } = showcasesModule,
  { useToastHost } = toastModule,
  useShowcaseLibraries = function useShowcaseLibraries(): ScreenLibraries {
    const { showcases, deleteShowcase, renameShowcase, refreshShowcases } =
        useShowcases(),
      { collections } = useCollections(),
      toastHost = useToastHost(),
      { confirm, dialog, isOpen: confirmOpen } = useConfirmation();
    return {
      collections,
      confirm,
      confirmOpen,
      deleteShowcase,
      dialog,
      refreshShowcases,
      renameShowcase,
      showcases,
      toastHost,
    };
  },
  useShowcaseIdentity = function useShowcaseIdentity(
    libraries: ScreenLibraries,
  ): ScreenIdentity {
    const { id } = useParams(),
      navigate = useNavigate(),
      showcaseId = Number(id),
      showcase =
        libraries.showcases.find((entry) => entry.id === showcaseId) ??
        undefined,
      showcaseName = showcase?.name ?? "Showcase";
    return { navigate, showcase, showcaseId, showcaseName };
  },
  useShowcaseLayoutState = function useShowcaseLayoutState(): ScreenLayout {
    const sectionReference = useRef<HTMLElement | null>(null),
      [cardFilter, setCardFilter] = useState<CardFilter>("all"),
      [photoSize, setPhotoSize] = usePhotoSize(),
      [catalogLayout, setCatalogLayout] = useCatalogLayout(),
      [showShortcutsHelp, setShowShortcutsHelp] = useState(false);
    return {
      cardFilter,
      catalogLayout,
      photoSize,
      sectionReference,
      setCardFilter,
      setCatalogLayout,
      setPhotoSize,
      setShowShortcutsHelp,
      showShortcutsHelp,
    };
  },
  useShowcaseDeleteState =
    function useShowcaseDeleteState(): ScreenDeleteState {
      const [deleting, setDeleting] = useState(false);
      return { deleting, setDeleting };
    },
  useShowcaseTreeState = function useShowcaseTreeState(
    libraries: ScreenLibraries,
    identity: ScreenIdentity,
  ): ScreenTree {
    return useShowcaseTree({
      refreshShowcases: libraries.refreshShowcases,
      showcaseId: identity.showcaseId,
      toastHost: libraries.toastHost,
    });
  },
  useShowcaseNameState = function useShowcaseNameState(
    libraries: ScreenLibraries,
    identity: ScreenIdentity,
  ): ScreenName {
    return useShowcaseNameField({
      renameShowcase: libraries.renameShowcase,
      showcase: identity.showcase,
      showcaseName: identity.showcaseName,
    });
  },
  useShowcaseViewState = function useShowcaseViewState(
    options: ViewStateOptions,
  ): ScreenView {
    return useShowcaseView({
      cardFilter: options.layout.cardFilter,
      loading: options.tree.loading,
      nodes: options.tree.nodes,
      sectionRef: options.layout.sectionReference,
      setAnnouncement: options.tree.setAnnouncement,
      showcaseId: options.identity.showcaseId,
      showcaseName: options.identity.showcaseName,
    });
  },
  useShowcaseDialogsState = function useShowcaseDialogsState(
    options: DialogsStateOptions,
  ): ScreenDialogs {
    return useShowcaseDialogs({
      categories: options.tree.categories,
      nodes: options.tree.nodes,
      onDeleteSuggestion: options.tree.handleDeleteSuggestion,
      sectionRef: options.layout.sectionReference,
      showcaseId: options.identity.showcaseId,
      showcases: options.libraries.showcases,
    });
  },
  useShowcaseCoreState = function useShowcaseCoreState(
    libraries: ScreenLibraries,
    identity: ScreenIdentity,
  ): CoreState {
    const layout = useShowcaseLayoutState(),
      deleteState = useShowcaseDeleteState(),
      tree = useShowcaseTreeState(libraries, identity),
      name = useShowcaseNameState(libraries, identity);
    return { deleteState, layout, name, tree };
  },
  useShowcaseScreenBase = function useShowcaseScreenBase(): ScreenBase {
    const libraries = useShowcaseLibraries(),
      identity = useShowcaseIdentity(libraries),
      { deleteState, layout, name, tree } = useShowcaseCoreState(
        libraries,
        identity,
      ),
      view = useShowcaseViewState({ identity, layout, tree }),
      dialogs = useShowcaseDialogsState({ identity, layout, libraries, tree });
    return {
      deleteState,
      dialogs,
      identity,
      layout,
      libraries,
      name,
      tree,
      view,
    };
  };

export default useShowcaseScreenBase;
