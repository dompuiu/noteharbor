/* oxlint-disable eslint/max-lines-per-function -- All notes data hook wires signals, load effect, and returned setters. */
import { type Accessor, createEffect, createSignal } from "solid-js";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import connectionModule from "./connection";
import errorMessage from "./error-message";
import noteFieldsModule from "./note-fields";

interface UseAllNotesDataOptions {
  readonly collections: Accessor<readonly DomainTypes.Collection[]>;
  readonly collectionsError: Accessor<string>;
  readonly loadingCollections: Accessor<boolean>;
}

interface AllNotesData {
  readonly loadError: Accessor<string>;
  readonly loading: Accessor<boolean>;
  readonly notes: Accessor<readonly DomainTypes.Note[]>;
  readonly reload: () => void;
  readonly reloadToken: Accessor<number>;
  readonly setNotes: (
    updater:
      | readonly DomainTypes.Note[]
      | ((current: readonly DomainTypes.Note[]) => readonly DomainTypes.Note[]),
  ) => void;
}

interface AllNotesLoadInput {
  readonly collections: readonly DomainTypes.Collection[];
  readonly collectionsError: string;
  readonly loadingCollections: boolean;
  readonly token: number;
}

interface AllNotesDataSetters {
  readonly resetEmpty: () => void;
  readonly setLoadError: (message: string) => void;
  readonly setLoading: (isLoading: boolean) => void;
  readonly setNotes: (notes: readonly DomainTypes.Note[]) => void;
}

const { getAllNotes } = apiModule,
  { reportConnectionFailure } = connectionModule,
  { allNotesListFields } = noteFieldsModule,
  noCleanup = (): void => undefined,
  errorReason = function errorReason(error: unknown): unknown {
    if (Error.isError(error) && "reason" in error) {
      return error.reason;
    }
    return undefined;
  },
  setNotesFromLoad = function setNotesFromLoad(
    isActive: () => boolean,
    setters: Readonly<AllNotesDataSetters>,
    notes: readonly DomainTypes.Note[],
  ): void {
    if (isActive()) {
      setters.setNotes(notes);
    }
  },
  reportNotesLoadFailure = function reportNotesLoadFailure(
    isActive: () => boolean,
    setters: Readonly<AllNotesDataSetters>,
    error: unknown,
  ): void {
    if (!isActive()) {
      return;
    }
    if (!reportConnectionFailure(errorReason(error))) {
      setters.setLoadError(errorMessage(error));
    }
  },
  finishNotesLoad = function finishNotesLoad(
    isActive: () => boolean,
    setters: Readonly<AllNotesDataSetters>,
  ): void {
    if (isActive()) {
      setters.setLoading(false);
    }
  },
  requestAllNotes = function requestAllNotes(
    collections: readonly DomainTypes.Collection[],
    setters: Readonly<AllNotesDataSetters>,
  ): () => void {
    let isActive = true;
    const hasActiveLoad = (): boolean => isActive;
    setters.setLoading(true);
    setters.setLoadError("");
    void getAllNotes(collections, allNotesListFields)
      .then((payload) => {
        setNotesFromLoad(hasActiveLoad, setters, payload.notes);
      })
      .catch((error: unknown) => {
        reportNotesLoadFailure(hasActiveLoad, setters, error);
      })
      .finally(() => {
        finishNotesLoad(hasActiveLoad, setters);
      });
    return (): void => {
      isActive = false;
    };
  },
  runAllNotesEffect = function runAllNotesEffect(
    input: Readonly<AllNotesLoadInput>,
    setters: Readonly<AllNotesDataSetters>,
  ): () => void {
    if (input.loadingCollections) {
      setters.setLoading(true);
      return noCleanup;
    }
    if (input.collectionsError !== "") {
      setters.setLoading(false);
      return noCleanup;
    }
    if (input.collections.length === 0) {
      setters.resetEmpty();
      return noCleanup;
    }
    return requestAllNotes(input.collections, setters);
  },
  useAllNotesData = function useAllNotesData(
    options: Readonly<UseAllNotesDataOptions>,
  ): AllNotesData {
    const [notes, setNotesSignal] = createSignal<readonly DomainTypes.Note[]>(
        [],
      ),
      [loading, setLoadingSignal] = createSignal(true),
      [loadError, setLoadErrorSignal] = createSignal(""),
      [reloadToken, setReloadTokenSignal] = createSignal(0),
      setters: AllNotesDataSetters = {
        resetEmpty: (): void => {
          setNotesSignal([]);
          setLoadErrorSignal("");
          setLoadingSignal(false);
        },
        setLoadError: (message: string): void => {
          setLoadErrorSignal(message);
        },
        setLoading: (isLoading: boolean): void => {
          setLoadingSignal(isLoading);
        },
        setNotes: (nextNotes: readonly DomainTypes.Note[]): void => {
          setNotesSignal(nextNotes);
        },
      };

    createEffect(
      () => {
        // Snapshot plain collection objects; the effect callback runs untracked.
        const effectInput: AllNotesLoadInput = {
          collections: options
            .collections()
            .map((collection) => ({ ...collection })),
          collectionsError: options.collectionsError(),
          loadingCollections: options.loadingCollections(),
          token: reloadToken(),
        };
        return effectInput;
      },
      (input) => runAllNotesEffect(input, setters),
    );

    return {
      loadError,
      loading,
      notes,
      reload: (): void => {
        setReloadTokenSignal((token) => token + 1);
      },
      reloadToken,
      setNotes: (updater): void => {
        if (typeof updater === "function") {
          setNotesSignal((current) => updater(current));
          return;
        }
        setNotesSignal(updater);
      },
    };
  };

export default useAllNotesData;
