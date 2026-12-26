"use no memo";

import type { ImageSlot } from "../../lib/note-form";
import type ReadonlyNoteImages from "./note-image-slot-types";
import domTypeGuards from "../../lib/dom-guards";
import pastedImagesModule from "../../lib/pasted-images";
import { useRef } from "react";

interface NoteImageSlotCardProperties {
  readonly images: ReadonlyNoteImages;
  readonly imagesGroupId: string;
  readonly slot: ImageSlot;
}

interface PastedImageClipboardEvent {
  readonly clipboardData: {
    readonly items: {
      readonly [Symbol.iterator]: () => Iterator<{
        readonly getAsFile: () => unknown;
        readonly type: string;
      }>;
    };
  };
  readonly preventDefault: () => void;
}

interface ImageDropEvent {
  readonly dataTransfer: {
    readonly files: Readonly<Record<number, LockedFile | undefined>>;
  };
  readonly preventDefault: () => void;
}

interface FileInputAccessors {
  readonly getForSlot: (slotKey: string) => LockedHTMLInputElement | undefined;
  readonly setForSlot: (
    slotKey: string,
    element: LockedHTMLInputElement | null,
  ) => void;
}

interface BooleanAccessors {
  readonly get: () => boolean;
  readonly set: (isValue: boolean) => void;
}

interface SlotCardInteractionContext {
  readonly fileInputAccessors: FileInputAccessors;
  readonly images: ReadonlyNoteImages;
  readonly openPickerAccessors: BooleanAccessors;
  readonly slot: ImageSlot;
}

interface SlotCardInteractions {
  readonly handleBlur: () => void;
  readonly handleClick: (
    event: LockedReactMouseEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly handleDragOver: (event: LockedDOMEvent) => void;
  readonly handleDrop: (event: ImageDropEvent) => void;
  readonly handleFileChange: (
    event: LockedReactChangeEvent<LockedHTMLInputElement>,
  ) => void;
  readonly handleFocus: () => void;
  readonly handleGenerateChange: (
    event: LockedReactChangeEvent<LockedHTMLInputElement>,
  ) => void;
  readonly handlePaste: (event: PastedImageClipboardEvent) => void;
  readonly handlePointerDown: (
    event: LockedReactPointerEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly setFileInputReference: (
    element: LockedHTMLInputElement | null,
  ) => void;
}

const { normalizePastedImageFile } = pastedImagesModule,
  useFileInputAccessors = function useFileInputAccessors(): FileInputAccessors {
    const reference = useRef<Record<string, LockedHTMLInputElement | null>>({});
    return {
      getForSlot: (slotKey: string): LockedHTMLInputElement | undefined =>
        reference.current[slotKey] ?? undefined,
      setForSlot: (
        slotKey: string,
        element: LockedHTMLInputElement | null,
      ): void => {
        Reflect.set(reference.current, slotKey, element);
      },
    };
  },
  useOpenPickerAccessors = function useOpenPickerAccessors(): BooleanAccessors {
    const reference = useRef(false);
    return {
      get: (): boolean => reference.current,
      set: (isValue: boolean): void => {
        reference.current = isValue;
      },
    };
  },
  getPastedImageFile = function getPastedImageFile(
    event: PastedImageClipboardEvent,
  ): LockedFile | undefined {
    const items = [...event.clipboardData.items],
      imageItem = items.find((item) => item.type.startsWith("image/")),
      file = imageItem?.getAsFile();
    if (file instanceof File) {
      return file;
    }
    return undefined;
  },
  applyPastedSlotFile = async function applyPastedSlotFile(
    event: PastedImageClipboardEvent,
    images: ReadonlyNoteImages,
    slot: ImageSlot,
  ): Promise<void> {
    const file = getPastedImageFile(event);
    if (!file) {
      return;
    }
    event.preventDefault();
    images.setSlotFile(slot, await normalizePastedImageFile(file));
  },
  createBlurHandler = function createBlurHandler(
    context: SlotCardInteractionContext,
  ): () => void {
    return function handleBlur(): void {
      context.images.setActivePasteSlot(
        (current: string | undefined): string | undefined => {
          if (current === context.slot.key) {
            return undefined;
          }
          return current;
        },
      );
    };
  },
  createClickHandler = function createClickHandler(
    context: SlotCardInteractionContext,
  ): (event: LockedReactMouseEvent<LockedHTMLButtonElement>) => void {
    return function handleClick(
      event: LockedReactMouseEvent<LockedHTMLButtonElement>,
    ): void {
      const opensPicker =
        event.detail === 0 || context.openPickerAccessors.get();
      context.openPickerAccessors.set(false);
      context.images.setActivePasteSlot(context.slot.key);
      event.currentTarget.focus();
      if (opensPicker) {
        context.fileInputAccessors.getForSlot(context.slot.key)?.click();
      }
    };
  },
  createPointerDownHandler = function createPointerDownHandler(
    context: SlotCardInteractionContext,
  ): (event: LockedReactPointerEvent<LockedHTMLButtonElement>) => void {
    return function handlePointerDown(
      event: LockedReactPointerEvent<LockedHTMLButtonElement>,
    ): void {
      context.openPickerAccessors.set(
        document.activeElement ===
          domTypeGuards.requireElement(event.currentTarget),
      );
    };
  },
  createDragOverHandler = function createDragOverHandler(
    context: SlotCardInteractionContext,
  ): (event: LockedDOMEvent) => void {
    return function handleDragOver(event: LockedDOMEvent): void {
      event.preventDefault();
      context.images.setActivePasteSlot(context.slot.key);
    };
  },
  createDropHandler = function createDropHandler(
    context: SlotCardInteractionContext,
  ): (event: ImageDropEvent) => void {
    return function handleDrop(event: ImageDropEvent): void {
      event.preventDefault();
      context.images.setSlotFile(context.slot, event.dataTransfer.files[0]);
    };
  },
  createFocusHandler = function createFocusHandler(
    context: SlotCardInteractionContext,
  ): () => void {
    return function handleFocus(): void {
      context.images.setActivePasteSlot(context.slot.key);
    };
  },
  createPasteHandler = function createPasteHandler(
    context: SlotCardInteractionContext,
  ): (event: PastedImageClipboardEvent) => void {
    return function handlePaste(event: PastedImageClipboardEvent): void {
      void applyPastedSlotFile(event, context.images, context.slot);
    };
  },
  createGenerateChangeHandler = function createGenerateChangeHandler(
    context: SlotCardInteractionContext,
  ): (event: LockedReactChangeEvent<LockedHTMLInputElement>) => void {
    return function handleGenerateChange(
      event: LockedReactChangeEvent<LockedHTMLInputElement>,
    ): void {
      context.images.setGeneratedThumbnail(
        context.slot.type,
        event.target.checked,
      );
    };
  },
  createFileChangeHandler = function createFileChangeHandler(
    context: SlotCardInteractionContext,
  ): (event: LockedReactChangeEvent<LockedHTMLInputElement>) => void {
    return function handleFileChange(
      event: LockedReactChangeEvent<LockedHTMLInputElement>,
    ): void {
      context.images.setSlotFile(context.slot, event.target.files?.[0]);
    };
  },
  createFileInputReferenceSetter = function createFileInputReferenceSetter(
    context: SlotCardInteractionContext,
  ): (element: LockedHTMLInputElement | null) => void {
    return function setFileInputReference(
      element: LockedHTMLInputElement | null,
    ): void {
      context.fileInputAccessors.setForSlot(context.slot.key, element);
    };
  },
  buildFocusHandlers = function buildFocusHandlers(
    context: SlotCardInteractionContext,
  ): Pick<
    SlotCardInteractions,
    "handleBlur" | "handleDragOver" | "handleDrop" | "handleFocus"
  > {
    return {
      handleBlur: createBlurHandler(context),
      handleDragOver: createDragOverHandler(context),
      handleDrop: createDropHandler(context),
      handleFocus: createFocusHandler(context),
    };
  },
  buildPointerHandlers = function buildPointerHandlers(
    context: SlotCardInteractionContext,
  ): Pick<
    SlotCardInteractions,
    "handleClick" | "handlePaste" | "handlePointerDown"
  > {
    return {
      handleClick: createClickHandler(context),
      handlePaste: createPasteHandler(context),
      handlePointerDown: createPointerDownHandler(context),
    };
  },
  buildValueHandlers = function buildValueHandlers(
    context: SlotCardInteractionContext,
  ): Pick<
    SlotCardInteractions,
    "handleFileChange" | "handleGenerateChange" | "setFileInputReference"
  > {
    return {
      handleFileChange: createFileChangeHandler(context),
      handleGenerateChange: createGenerateChangeHandler(context),
      setFileInputReference: createFileInputReferenceSetter(context),
    };
  },
  createSlotCardInteractions = function createSlotCardInteractions(
    context: SlotCardInteractionContext,
  ): SlotCardInteractions {
    return {
      ...buildFocusHandlers(context),
      ...buildPointerHandlers(context),
      ...buildValueHandlers(context),
    };
  },
  useNoteImageSlotCardInteractions = function useNoteImageSlotCardInteractions(
    properties: NoteImageSlotCardProperties,
  ): SlotCardInteractions {
    const fileInputAccessors = useFileInputAccessors(),
      openPickerAccessors = useOpenPickerAccessors(),
      context: SlotCardInteractionContext = {
        fileInputAccessors,
        images: properties.images,
        openPickerAccessors,
        slot: properties.slot,
      };
    return createSlotCardInteractions(context);
  },
  noteImageSlotCardInteractionsModule = {
    useNoteImageSlotCardInteractions,
  };

export default noteImageSlotCardInteractionsModule;
