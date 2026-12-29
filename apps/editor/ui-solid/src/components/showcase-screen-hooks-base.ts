/* oxlint-disable eslint/arrow-body-style, eslint/capitalized-comments, eslint/max-lines-per-function, eslint/sort-imports, typescript/explicit-function-return-type, typescript/prefer-readonly-parameter-types, unicorn-js/no-adjacent-block-comments, unicorn/no-null -- The showcase-screen-hooks-base module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import type { CardFilter } from "../lib/showcase-screen";
import type ShowcaseScreenModelTypes from "./showcase-screen-model-types";
import { createMemo, createSignal } from "solid-js";
import { useNavigate, useParams } from "@solidjs/router";
import catalogLayoutModule from "../lib/catalog-layout";
import collectionsModule from "../lib/collections";
import confirmDialogModule from "./confirm-dialog";
import photoSizeModule from "../lib/photo-size";
import showcasesModule from "../lib/showcases";
import toastModule from "./toast";
import useShowcaseDialogs from "../lib/use-showcase-dialogs";
/* jscpd:ignore-start */
import useShowcaseNameField from "../lib/showcase-name-field-model";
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

const { useCatalogLayout: useCatalogLayoutSolid } = catalogLayoutModule,
  /* jscpd:ignore-end */
  { useCollections: useCollectionsSolid } = collectionsModule,
  { useConfirmation: useConfirmationSolid } = confirmDialogModule,
  { usePhotoSize: usePhotoSizeSolid } = photoSizeModule,
  { useShowcases: useShowcasesSolid } = showcasesModule,
  { useToastHost: useToastHostSolid } = toastModule,
  useShowcaseLibrariesSolid =
    function useShowcaseLibrariesSolid(): ScreenLibraries {
      const showcasesSolid = useShowcasesSolid(),
        collectionsContextSolid = useCollectionsSolid(),
        toastHostSolid = useToastHostSolid(),
        confirmationSolid = useConfirmationSolid();
      return {
        get collections() {
          return collectionsContextSolid.collections;
        },
        confirm: confirmationSolid.confirm,
        get confirmOpen(): boolean {
          return confirmationSolid.isOpen;
        },
        deleteShowcase: showcasesSolid.deleteShowcase,
        dialog: confirmationSolid.dialog,
        refreshShowcases: showcasesSolid.refreshShowcases,
        renameShowcase: showcasesSolid.renameShowcase,
        get showcases() {
          return showcasesSolid.showcases;
        },
        toastHost: toastHostSolid,
      };
    },
  useShowcaseIdentitySolid = function useShowcaseIdentitySolid(
    librariesSolid: ScreenLibraries,
  ): ScreenIdentity {
    const parametersSolid = useParams(),
      navigateSolid = useNavigate(),
      showcaseIdSolid = createMemo((): number => Number(parametersSolid.id)),
      showcaseSolid = createMemo((): ScreenIdentity["showcase"] => {
        return (
          librariesSolid.showcases.find(
            (entrySolid) => entrySolid.id === showcaseIdSolid(),
          ) ?? undefined
        );
      }),
      showcaseNameSolid = createMemo(
        (): string => showcaseSolid()?.name ?? "Showcase",
      );
    return {
      navigate: navigateSolid,
      get showcase() {
        return showcaseSolid();
      },
      get showcaseId(): number {
        return showcaseIdSolid();
      },
      get showcaseName(): string {
        return showcaseNameSolid();
      },
    };
  },
  useShowcaseLayoutStateSolid =
    function useShowcaseLayoutStateSolid(): ScreenLayout {
      const sectionReferenceSolid: LockedReferenceObject<LockedHTMLElement | null> =
          { current: null },
        [cardFilterSolid, setCardFilterSolid] = createSignal<CardFilter>("all"),
        [photoSizeSolid, setPhotoSizeValueSolid] = usePhotoSizeSolid(),
        [catalogLayoutSolid, setCatalogLayoutValueSolid] =
          useCatalogLayoutSolid(),
        [showShortcutsHelpSolid, setShowShortcutsHelpSolid] =
          createSignal(false);
      return {
        get cardFilter(): CardFilter {
          return cardFilterSolid();
        },
        get catalogLayout(): ScreenLayout["catalogLayout"] {
          return catalogLayoutSolid();
        },
        get photoSize(): ScreenLayout["photoSize"] {
          return photoSizeSolid();
        },
        sectionReference: sectionReferenceSolid,
        setCardFilter: setCardFilterSolid,
        setCatalogLayout: setCatalogLayoutValueSolid,
        setPhotoSize: setPhotoSizeValueSolid,
        setShowShortcutsHelp: setShowShortcutsHelpSolid,
        get showShortcutsHelp(): boolean {
          return showShortcutsHelpSolid();
        },
      };
    },
  useShowcaseDeleteStateSolid =
    function useShowcaseDeleteStateSolid(): ScreenDeleteState {
      const [deletingSolid, setDeletingSolid] = createSignal(false);
      return {
        get deleting(): boolean {
          return deletingSolid();
        },
        setDeleting: setDeletingSolid,
      };
    },
  useShowcaseTreeStateSolid = function useShowcaseTreeStateSolid(
    librariesSolid: ScreenLibraries,
    identitySolid: ScreenIdentity,
  ): ScreenTree {
    return useShowcaseTree({
      get refreshShowcases() {
        return librariesSolid.refreshShowcases;
      },
      get showcaseId() {
        return identitySolid.showcaseId;
      },
      get toastHost() {
        return librariesSolid.toastHost;
      },
    });
  },
  useShowcaseNameStateSolid = function useShowcaseNameStateSolid(
    librariesSolid: ScreenLibraries,
    identitySolid: ScreenIdentity,
  ): ScreenName {
    return useShowcaseNameField({
      get renameShowcase() {
        return librariesSolid.renameShowcase;
      },
      get showcase() {
        return identitySolid.showcase;
      },
      get showcaseName() {
        return identitySolid.showcaseName;
      },
    });
  },
  useShowcaseViewStateSolid = function useShowcaseViewStateSolid(
    optionsSolid: ViewStateOptions,
  ): ScreenView {
    return useShowcaseView({
      get cardFilter() {
        return optionsSolid.layout.cardFilter;
      },
      get loading() {
        return optionsSolid.tree.loading;
      },
      get nodes() {
        return optionsSolid.tree.nodes;
      },
      get sectionRef() {
        return optionsSolid.layout.sectionReference;
      },
      get setAnnouncement() {
        return optionsSolid.tree.setAnnouncement;
      },
      get showcaseId() {
        return optionsSolid.identity.showcaseId;
      },
      get showcaseName() {
        return optionsSolid.identity.showcaseName;
      },
    });
  },
  useShowcaseDialogsStateSolid = function useShowcaseDialogsStateSolid(
    optionsSolid: DialogsStateOptions,
  ): ScreenDialogs {
    return useShowcaseDialogs({
      get categories() {
        return optionsSolid.tree.categories;
      },
      get nodes() {
        return optionsSolid.tree.nodes;
      },
      get onDeleteSuggestion() {
        return optionsSolid.tree.handleDeleteSuggestion;
      },
      get sectionRef() {
        return optionsSolid.layout.sectionReference;
      },
      get showcaseId() {
        return optionsSolid.identity.showcaseId;
      },
      get showcases() {
        return optionsSolid.libraries.showcases;
      },
    });
  },
  useShowcaseCoreStateSolid = function useShowcaseCoreStateSolid(
    librariesSolid: ScreenLibraries,
    identitySolid: ScreenIdentity,
  ): CoreState {
    const layoutSolid = useShowcaseLayoutStateSolid(),
      deleteStateSolid = useShowcaseDeleteStateSolid(),
      treeSolid = useShowcaseTreeStateSolid(librariesSolid, identitySolid),
      nameSolid = useShowcaseNameStateSolid(librariesSolid, identitySolid);
    return {
      deleteState: deleteStateSolid,
      layout: layoutSolid,
      name: nameSolid,
      tree: treeSolid,
    };
  },
  useShowcaseScreenBaseSolid =
    function useShowcaseScreenBaseSolid(): ScreenBase {
      const librariesSolid = useShowcaseLibrariesSolid(),
        identitySolid = useShowcaseIdentitySolid(librariesSolid),
        {
          deleteState: deleteStateSolid,
          layout: layoutSolid,
          name: nameSolid,
          tree: treeSolid,
        } = useShowcaseCoreStateSolid(librariesSolid, identitySolid),
        viewSolid = useShowcaseViewStateSolid({
          identity: identitySolid,
          layout: layoutSolid,
          tree: treeSolid,
        }),
        dialogsSolid = useShowcaseDialogsStateSolid({
          identity: identitySolid,
          layout: layoutSolid,
          libraries: librariesSolid,
          tree: treeSolid,
        });
      return {
        deleteState: deleteStateSolid,
        dialogs: dialogsSolid,
        identity: identitySolid,
        layout: layoutSolid,
        libraries: librariesSolid,
        name: nameSolid,
        tree: treeSolid,
        view: viewSolid,
      };
    };

export default useShowcaseScreenBaseSolid;
