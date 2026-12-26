"use no memo";

import type ApiTypes from "../types/api";
import archiveFilesModule from "./archive-files";
import { useState } from "react";

interface ArchiveDropHandlers {
  readonly onBlur: () => void;
  readonly onDragEnter: (
    event: LockedReactDragEvent<LockedHTMLDivElement>,
  ) => void;
  readonly onDragLeave: (
    event: LockedReactDragEvent<LockedHTMLDivElement>,
  ) => void;
  readonly onDragOver: (
    event: LockedReactDragEvent<LockedHTMLDivElement>,
  ) => void;
  readonly onDrop: (event: LockedReactDragEvent<LockedHTMLDivElement>) => void;
  readonly onFocus: () => void;
}

interface ArchiveDropState {
  readonly archiveDropActive: boolean;
  readonly archiveUploadProgress: ApiTypes.UploadProgressEvent | undefined;
  readonly setArchiveDropActive: (isActive: boolean) => void;
  readonly setArchiveUploadProgress: (
    progress: ApiTypes.UploadProgressEvent | undefined,
  ) => void;
}

interface ArchiveDropContext {
  readonly chooseArchive: (file?: LockedFile) => void;
  readonly isBusy: boolean;
  readonly setArchiveDropActive: (isActive: boolean) => void;
}

interface ArchiveDropControls extends ArchiveDropState {
  readonly dropHandlers: ArchiveDropHandlers;
}

interface ArchiveDropOptions {
  readonly isBusy: boolean;
}

interface ArchiveDropSelection {
  readonly chooseArchive: (file?: LockedFile) => void;
}

const { getDroppedArchiveFile } = archiveFilesModule,
  useArchiveDropState = function useArchiveDropState(): ArchiveDropState {
    const [archiveDropActive, setArchiveDropActive] = useState(false),
      [archiveUploadProgress, setArchiveUploadProgress] = useState<
        ApiTypes.UploadProgressEvent | undefined
      >();
    return {
      archiveDropActive,
      archiveUploadProgress,
      setArchiveDropActive,
      setArchiveUploadProgress,
    };
  },
  handleArchiveDragEnter = function handleArchiveDragEnter(
    event: LockedReactDragEvent<LockedHTMLDivElement>,
    context: ArchiveDropContext,
  ): void {
    event.preventDefault();
    context.setArchiveDropActive(true);
  },
  handleArchiveDragLeave = function handleArchiveDragLeave(
    event: LockedReactDragEvent<LockedHTMLDivElement>,
    context: ArchiveDropContext,
  ): void {
    // Moving between the zone's own children fires a leave; the pointer is
    // Still inside, so the highlight stays.
    if (
      event.relatedTarget instanceof Node &&
      event.currentTarget.contains(event.relatedTarget)
    ) {
      return;
    }
    context.setArchiveDropActive(false);
  },
  handleArchiveDrop = function handleArchiveDrop(
    event: LockedReactDragEvent<LockedHTMLDivElement>,
    context: ArchiveDropContext,
  ): void {
    event.preventDefault();
    context.setArchiveDropActive(false);
    if (context.isBusy) {
      return;
    }
    const droppedFile = getDroppedArchiveFile(event);
    if (droppedFile) {
      context.chooseArchive(droppedFile);
    }
  },
  createDropActiveHandler = function createDropActiveHandler(
    context: ArchiveDropContext,
    isActive: boolean,
  ): () => void {
    return function handleDropActive(): void {
      context.setArchiveDropActive(isActive);
    };
  },
  createDragEnterHandler = function createDragEnterHandler(
    context: ArchiveDropContext,
  ): (event: LockedReactDragEvent<LockedHTMLDivElement>) => void {
    return function handleDragEnter(
      event: LockedReactDragEvent<LockedHTMLDivElement>,
    ): void {
      handleArchiveDragEnter(event, context);
    };
  },
  createDragLeaveHandler = function createDragLeaveHandler(
    context: ArchiveDropContext,
  ): (event: LockedReactDragEvent<LockedHTMLDivElement>) => void {
    return function handleDragLeave(
      event: LockedReactDragEvent<LockedHTMLDivElement>,
    ): void {
      handleArchiveDragLeave(event, context);
    };
  },
  createDropHandler = function createDropHandler(
    context: ArchiveDropContext,
  ): (event: LockedReactDragEvent<LockedHTMLDivElement>) => void {
    return function handleDrop(
      event: LockedReactDragEvent<LockedHTMLDivElement>,
    ): void {
      handleArchiveDrop(event, context);
    };
  },
  createDropHandlers = function createDropHandlers(
    context: ArchiveDropContext,
  ): ArchiveDropHandlers {
    const dragEnter = createDragEnterHandler(context),
      dragLeave = createDragLeaveHandler(context),
      drop = createDropHandler(context);
    return {
      onBlur: createDropActiveHandler(context, false),
      onDragEnter: dragEnter,
      onDragLeave: dragLeave,
      onDragOver: dragEnter,
      onDrop: drop,
      onFocus: createDropActiveHandler(context, true),
    };
  },
  useArchiveDropControls = function useArchiveDropControls(
    options: ArchiveDropOptions,
    selection: ArchiveDropSelection,
  ): ArchiveDropControls {
    const dropState = useArchiveDropState(),
      context = {
        chooseArchive: selection.chooseArchive,
        isBusy: options.isBusy,
        setArchiveDropActive: dropState.setArchiveDropActive,
      },
      dropHandlers = createDropHandlers(context);
    return {
      ...dropState,
      dropHandlers,
    };
  },
  archiveImportDropModule = {
    useArchiveDropControls,
  };

export default archiveImportDropModule;
