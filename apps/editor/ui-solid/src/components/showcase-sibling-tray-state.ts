/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, eslint/sort-keys, typescript/explicit-function-return-type, typescript/prefer-readonly-parameter-types, unicorn-js/prefer-smaller-scope, unicorn/no-null, unicorn/no-useless-undefined -- The showcase-sibling-tray-state module keeps the ported React structure and co-located handlers. */
import { createSignal } from "solid-js";
import type DomainTypes from "../types/domain";
import type ShowcaseSiblingTrayTypes from "./showcase-sibling-tray-types";
import apiModule from "../lib/api";
import reactiveModule from "../lib/reactive";
import showcaseSiblingTrayChromeModule from "./showcase-sibling-tray-chrome";
import showcaseSiblingTrayPreviewStateModule from "./showcase-sibling-tray-preview-state";
import useAsyncResource from "../lib/use-async-resource";
import useShowcaseSiblingTrayKeyboard from "../lib/use-showcase-sibling-tray-keyboard";

type ShowcaseSiblingTrayProperties =
  ShowcaseSiblingTrayTypes["ShowcaseSiblingTrayProperties"];
type SiblingResource = ShowcaseSiblingTrayTypes["SiblingResource"];
type SiblingInteraction = ShowcaseSiblingTrayTypes["SiblingInteraction"];
type SiblingResources = ShowcaseSiblingTrayTypes["SiblingResources"];
type SiblingTrayModel = ShowcaseSiblingTrayTypes["SiblingTrayModel"];
type SiblingPreviewItem = ShowcaseSiblingTrayTypes["SiblingPreviewItem"];
type NoteIdSource = number | undefined | (() => number | undefined);

const { getNoteSiblings: getNoteSiblingsSolid } = apiModule,
  { traySubtitle: traySubtitleSolid } = showcaseSiblingTrayChromeModule,
  {
    useSiblingTrayPreviewControls: useSiblingTrayPreviewControlsSolid,
    useSiblingTrayPreviewItems: useSiblingTrayPreviewItemsSolid,
  } = showcaseSiblingTrayPreviewStateModule,
  { createDomId: createDomIdSolid } = reactiveModule,
  readNoteIdSolid = function readNoteIdSolid(
    sourceSolid: NoteIdSource,
  ): number | undefined {
    if (typeof sourceSolid === "function") {
      return sourceSolid();
    }
    return sourceSolid;
  },
  loadSiblingsForSolid = async function loadSiblingsForSolid(
    noteIdSolid: number | undefined,
  ): Promise<readonly DomainTypes.Note[] | undefined> {
    if (noteIdSolid === undefined) {
      return undefined;
    }
    const loadedSiblingsSolid = await getNoteSiblingsSolid(noteIdSolid);
    return loadedSiblingsSolid;
  },
  siblingResourceOptionsSolid = function siblingResourceOptionsSolid(
    onStartSolid: () => void,
  ): {
    readonly clearOnError: boolean;
    readonly errorFallback: string;
    readonly initial: readonly DomainTypes.Note[];
    readonly onStart: () => void;
  } {
    return {
      clearOnError: true,
      errorFallback: "Could not load the siblings.",
      initial: [],
      get onStart(): () => void {
        return onStartSolid;
      },
    };
  },
  useSiblingTraySiblingsSolid = function useSiblingTraySiblingsSolid(
    noteIdSolid: NoteIdSource,
    onStartSolid: () => void,
  ): SiblingResource {
    const loadSolid = async function loadSolid(): Promise<
      readonly DomainTypes.Note[] | undefined
    > {
      const loadedSiblingsSolid = await loadSiblingsForSolid(
        readNoteIdSolid(noteIdSolid),
      );
      return loadedSiblingsSolid;
    };
    return useAsyncResource<readonly DomainTypes.Note[]>(
      loadSolid,
      (): readonly unknown[] => [readNoteIdSolid(noteIdSolid)],
      siblingResourceOptionsSolid(onStartSolid),
    );
  },
  useSelectHandlerSolid = function useSelectHandlerSolid(
    replaceButtonReferenceSolid: LockedReferenceObject<LockedHTMLButtonElement | null>,
    setSelectedIdSolid: SiblingInteraction["setSelectedId"],
  ): SiblingInteraction["selectSibling"] {
    return (siblingSolid, eventSolid): void => {
      setSelectedIdSolid(siblingSolid.id);
      if (eventSolid.detail === 0) {
        requestAnimationFrame(() => {
          replaceButtonReferenceSolid.current?.focus();
        });
      }
    };
  },
  useSiblingTrayInteractionSolid =
    function useSiblingTrayInteractionSolid(): SiblingInteraction {
      const titleIdSolid = createDomIdSolid("showcase-tray"),
        panelReference: LockedReferenceObject<LockedHTMLElement | null> = {
          current: null,
        },
        replaceButtonReference: LockedReferenceObject<LockedHTMLButtonElement | null> =
          { current: null },
        [selectedIdSignal, setSelectedId] = createSignal<number | undefined>(
          undefined,
        ),
        [replacingSignal, setReplacing] = createSignal(false),
        selectSiblingSolid = useSelectHandlerSolid(
          replaceButtonReference,
          setSelectedId,
        );
      return {
        panelReference,
        replaceButtonReference,
        get replacing(): boolean {
          return replacingSignal();
        },
        get selectedId(): number | undefined {
          return selectedIdSignal();
        },
        selectSibling: selectSiblingSolid,
        setReplacing,
        setSelectedId,
        titleId: titleIdSolid,
      };
    },
  useSiblingTrayResourcesSolid = function useSiblingTrayResourcesSolid(
    noteIdSolid: NoteIdSource,
    setSelectedIdSolid: SiblingInteraction["setSelectedId"],
  ): SiblingResources {
    const siblingsSolid = useSiblingTraySiblingsSolid(noteIdSolid, (): void => {
        setSelectedIdSolid(undefined);
      }),
      previewItemsSolid = useSiblingTrayPreviewItemsSolid(
        (): readonly DomainTypes.Note[] => siblingsSolid.data,
      );
    return {
      get previewItems() {
        return previewItemsSolid();
      },
      siblings: siblingsSolid,
    };
  },
  useSiblingTrayModelSolid = function useSiblingTrayModelSolid(
    propertiesSolid: ShowcaseSiblingTrayProperties,
  ): SiblingTrayModel {
    const interactionSolid = useSiblingTrayInteractionSolid(),
      noteIdSolid = (): number | undefined => propertiesSolid.node.note?.id,
      resourcesSolid = useSiblingTrayResourcesSolid(
        noteIdSolid,
        interactionSolid.setSelectedId,
      ),
      previewSolid = useSiblingTrayPreviewControlsSolid(
        (): readonly SiblingPreviewItem[] => resourcesSolid.previewItems,
      );
    useShowcaseSiblingTrayKeyboard({
      get loading(): boolean {
        return resourcesSolid.siblings.loading;
      },
      get onClose(): () => void {
        return propertiesSolid.onClose;
      },
      panelRef: interactionSolid.panelReference,
      get previewIndex(): number | undefined {
        return previewSolid.previewIndex;
      },
      get previewOpen(): boolean {
        return propertiesSolid.previewOpen ?? false;
      },
      get siblings(): readonly DomainTypes.Note[] {
        return resourcesSolid.siblings.data;
      },
    });
    return {
      interaction: interactionSolid,
      get note(): DomainTypes.Note | undefined {
        return propertiesSolid.node.note ?? undefined;
      },
      preview: previewSolid,
      properties: propertiesSolid,
      resources: resourcesSolid,
    };
  },
  siblingTraySubtitleSolid = function siblingTraySubtitleSolid(
    modelSolid: SiblingTrayModel,
    inShowcaseSolid: Readonly<Set<number>>,
  ): string {
    const dataSolid = modelSolid.resources.siblings.data,
      availableSolid = dataSolid.filter(
        (siblingSolid) => !inShowcaseSolid.has(siblingSolid.id),
      ),
      alreadyHereSolid = dataSolid.length - availableSolid.length;
    return traySubtitleSolid({
      alreadyHere: alreadyHereSolid,
      available: availableSolid,
      error: modelSolid.resources.siblings.error,
      loading: modelSolid.resources.siblings.loading,
      siblings: dataSolid,
    });
  },
  siblingTrayViewSolid = function siblingTrayViewSolid(
    modelSolid: SiblingTrayModel,
  ): ShowcaseSiblingTrayTypes["SiblingTrayView"] {
    return {
      get inShowcase(): Readonly<Set<number>> {
        return new Set(modelSolid.properties.inShowcaseNoteIds);
      },
      get selected(): DomainTypes.Note | undefined {
        const selectedIdSolid = modelSolid.interaction.selectedId;
        return (
          modelSolid.resources.siblings.data.find(
            (siblingSolid) => siblingSolid.id === selectedIdSolid,
          ) ?? undefined
        );
      },
      get subtitle(): string {
        const inShowcaseSolid: Readonly<Set<number>> = new Set(
          modelSolid.properties.inShowcaseNoteIds,
        );
        return siblingTraySubtitleSolid(modelSolid, inShowcaseSolid);
      },
    };
  },
  showcaseSiblingTrayStateModuleSolid = {
    siblingTrayView: siblingTrayViewSolid,
    useSiblingTrayModel: useSiblingTrayModelSolid,
  };

export default showcaseSiblingTrayStateModuleSolid;
