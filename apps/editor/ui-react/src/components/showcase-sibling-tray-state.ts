"use no memo";

import {
  type Dispatch,
  type SetStateAction,
  useId,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import type ShowcaseSiblingTrayTypes from "./showcase-sibling-tray-types";
import apiModule from "../lib/api";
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

interface SiblingResourceOptions {
  readonly clearOnError: boolean;
  readonly errorFallback: string;
  readonly initial: readonly DomainTypes.Note[];
  readonly onStart: () => void;
}

const { getNoteSiblings } = apiModule,
  { traySubtitle } = showcaseSiblingTrayChromeModule,
  { useSiblingTrayPreviewControls, useSiblingTrayPreviewItems } =
    showcaseSiblingTrayPreviewStateModule,
  loadSiblingsFor = async function loadSiblingsFor(
    noteId: number | undefined,
  ): Promise<readonly DomainTypes.Note[] | undefined> {
    if (noteId === undefined) {
      return undefined;
    }
    const loadedSiblings = await getNoteSiblings(noteId);
    return loadedSiblings;
  },
  siblingResourceOptions = function siblingResourceOptions(
    onStart: () => void,
  ): SiblingResourceOptions {
    return {
      clearOnError: true,
      errorFallback: "Could not load the siblings.",
      initial: [],
      onStart,
    };
  },
  useSiblingTraySiblings = function useSiblingTraySiblings(
    noteId: number | undefined,
    onStart: () => void,
  ): SiblingResource {
    const load = async function load(): Promise<
      readonly DomainTypes.Note[] | undefined
    > {
      const loadedSiblings = await loadSiblingsFor(noteId);
      return loadedSiblings;
    };
    return useAsyncResource<readonly DomainTypes.Note[]>(
      load,
      [noteId],
      siblingResourceOptions(onStart),
    );
  },
  useSelectHandler = function useSelectHandler(
    replaceButtonReference: LockedReferenceObject<LockedHTMLButtonElement | null>,
    setSelectedId: Dispatch<SetStateAction<number | undefined>>,
  ): SiblingInteraction["selectSibling"] {
    return (sibling, event): void => {
      setSelectedId(sibling.id);
      if (event.detail === 0) {
        requestAnimationFrame(() => replaceButtonReference.current?.focus());
      }
    };
  },
  useSiblingTrayInteraction =
    function useSiblingTrayInteraction(): SiblingInteraction {
      const titleId = useId(),
        panelReference = useRef<LockedHTMLElement | null>(null),
        replaceButtonReference = useRef<HTMLButtonElement | null>(null),
        [selectedId, setSelectedId] = useState<number | undefined>(),
        [replacing, setReplacing] = useState(false),
        selectSibling = useSelectHandler(replaceButtonReference, setSelectedId);
      return {
        panelReference,
        replaceButtonReference,
        replacing,
        selectSibling,
        selectedId,
        setReplacing,
        setSelectedId,
        titleId,
      };
    },
  useSiblingTrayResources = function useSiblingTrayResources(
    noteId: number | undefined,
    setSelectedId: SiblingInteraction["setSelectedId"],
  ): SiblingResources {
    const siblings = useSiblingTraySiblings(noteId, (): void => {
      setSelectedId(undefined);
    });
    return {
      previewItems: useSiblingTrayPreviewItems(siblings.data),
      siblings,
    };
  },
  useSiblingTrayModel = function useSiblingTrayModel(
    properties: ShowcaseSiblingTrayProperties,
  ): SiblingTrayModel {
    const interaction = useSiblingTrayInteraction(),
      note = properties.node.note ?? undefined,
      resources = useSiblingTrayResources(note?.id, interaction.setSelectedId),
      preview = useSiblingTrayPreviewControls(resources.previewItems);
    useShowcaseSiblingTrayKeyboard({
      loading: resources.siblings.loading,
      onClose: properties.onClose,
      panelRef: interaction.panelReference,
      previewIndex: preview.previewIndex,
      previewOpen: properties.previewOpen ?? false,
      siblings: resources.siblings.data,
    });
    return { interaction, note, preview, properties, resources };
  },
  siblingTraySubtitle = function siblingTraySubtitle(
    model: SiblingTrayModel,
    inShowcase: Readonly<Set<number>>,
  ): string {
    const available = model.resources.siblings.data.filter(
        (sibling) => !inShowcase.has(sibling.id),
      ),
      alreadyHere = model.resources.siblings.data.length - available.length;
    return traySubtitle({
      alreadyHere,
      available,
      error: model.resources.siblings.error,
      loading: model.resources.siblings.loading,
      siblings: model.resources.siblings.data,
    });
  },
  siblingTrayView = function siblingTrayView(
    model: SiblingTrayModel,
  ): ShowcaseSiblingTrayTypes["SiblingTrayView"] {
    const inShowcase = new Set(model.properties.inShowcaseNoteIds),
      selected =
        model.resources.siblings.data.find(
          (sibling) => sibling.id === model.interaction.selectedId,
        ) ?? undefined;
    return {
      inShowcase,
      selected,
      subtitle: siblingTraySubtitle(model, inShowcase),
    };
  },
  showcaseSiblingTrayStateModule = {
    siblingTrayView,
    useSiblingTrayModel,
  };

export default showcaseSiblingTrayStateModule;
