/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/sort-keys, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn-js/consistent-arrow-return-style, unicorn/catch-error-name, unicorn/no-null -- The showcase-catalog-shell-form-state module keeps the ported React structure and co-located handlers. */
import { type Setter, createMemo, createSignal } from "solid-js";
import type DomainTypes from "../types/domain";
import showcaseTreeModule from "../lib/showcase-tree";
import textValue from "../lib/text";

interface ShellEntryDetails {
  readonly denomination: string;
  readonly issue_date: string;
  readonly notes: string;
  readonly source: string;
}

interface ShellEntryOptions {
  readonly catalogNumbers: readonly string[];
  readonly denomination: string;
  readonly editing: boolean;
  readonly issueDate: string;
  readonly notes: string;
  readonly source: string;
}

interface SubmitShellOptions {
  readonly entries: readonly DomainTypes.CatalogEntry[];
  readonly onAdd:
    | ((
        entriesSolid: readonly DomainTypes.CatalogEntry[],
      ) => Promise<void> | void)
    | undefined;
  readonly onClose: (() => void) | undefined;
  readonly setBusy: (isBusySolid: boolean) => void;
  readonly setError: (messageSolid: string) => void;
}

interface CatalogShellFieldValues {
  readonly catalogs: string;
  readonly denomination: string;
  readonly issueDate: string;
  readonly notes: string;
  readonly source: string;
}

type CatalogShellFieldSetter = Setter<CatalogShellFieldValues>;

interface CatalogShellFieldHandlers {
  readonly onCatalogsChange: (valueSolid: string) => void;
  readonly onDenominationChange: (valueSolid: string) => void;
  readonly onIssueDateChange: (valueSolid: string) => void;
  readonly onNotesChange: (valueSolid: string) => void;
  readonly onSourceChange: (valueSolid: string) => void;
}

type CatalogShellFieldsState = CatalogShellFieldValues &
  CatalogShellFieldHandlers & {
    readonly catalogNumbers: readonly string[];
    readonly entryCount: number;
    readonly firstFieldReference: LockedReferenceObject<LockedHTMLInputElement | null>;
    readonly isEditing: boolean;
  };

interface CatalogShellBusyState {
  readonly busy: boolean;
  readonly error: string;
  readonly setBusy: Setter<boolean>;
  readonly setError: Setter<string>;
}

interface CatalogShellStatusState {
  readonly busy: boolean;
  readonly canSubmit: boolean;
  readonly error: string;
  readonly preview: DomainTypes.CatalogEntry;
  readonly previewIdentity: string;
  readonly submit: (eventSolid: LockedDOMFormEvent) => Promise<void>;
}

interface ShowcaseCatalogShellFormProperties {
  readonly entry?: DomainTypes.CatalogEntry;
  readonly onAdd?: (
    entriesSolid: readonly DomainTypes.CatalogEntry[],
  ) => Promise<void> | void;
  readonly onClose?: () => void;
  readonly parentLabel?: string;
  readonly submitLabel?: string;
}

const {
    catalogEntryIdentity: catalogEntryIdentitySolid,
    normalizeCatalogEntry: normalizeCatalogEntrySolid,
  } = showcaseTreeModule,
  parseCatalogNumbersSolid = function parseCatalogNumbersSolid(
    rawSolid: unknown,
  ): readonly string[] {
    return textValue(rawSolid ?? "")
      .split(",")
      .map((valueSolid) => valueSolid.trim())
      .filter(Boolean);
  },
  resolveCatalogNumbersSolid = function resolveCatalogNumbersSolid(
    isEditingSolid: boolean,
    catalogsSolid: string,
  ): readonly string[] {
    if (isEditingSolid) {
      if (catalogsSolid.trim()) {
        return [catalogsSolid.trim()];
      }
      return [];
    }
    return parseCatalogNumbersSolid(catalogsSolid);
  },
  resolveSubmitErrorSolid = function resolveSubmitErrorSolid(
    submitErrorSolid: unknown,
  ): string {
    let valueSolid = "";
    if (Error.isError(submitErrorSolid)) {
      valueSolid = submitErrorSolid.message;
    }
    return valueSolid || "Could not add the placeholders.";
  },
  buildShellEntryDetailsSolid = function buildShellEntryDetailsSolid(
    propertiesSolid: ShellEntryOptions,
  ): ShellEntryDetails {
    return {
      denomination: propertiesSolid.denomination,
      issue_date: propertiesSolid.issueDate,
      notes: propertiesSolid.notes,
      source: propertiesSolid.source,
    };
  },
  createShellEntrySolid = function createShellEntrySolid(
    detailsSolid: ShellEntryDetails,
    catalogNumberSolid: string | undefined,
  ): DomainTypes.CatalogEntry {
    return normalizeCatalogEntrySolid({
      ...detailsSolid,
      catalog_number: catalogNumberSolid,
    });
  },
  buildShellEntriesSolid = function buildShellEntriesSolid(
    propertiesSolid: ShellEntryOptions,
  ): readonly DomainTypes.CatalogEntry[] {
    const detailsSolid = buildShellEntryDetailsSolid(propertiesSolid);
    if (propertiesSolid.editing) {
      return [
        createShellEntrySolid(detailsSolid, propertiesSolid.catalogNumbers[0]),
      ];
    }
    return propertiesSolid.catalogNumbers.map((catalogNumberSolid) => {
      const returnValueSolid = createShellEntrySolid(
        detailsSolid,
        catalogNumberSolid,
      );
      return returnValueSolid;
    });
  },
  submitShellEntriesSolid = async function submitShellEntriesSolid(
    propertiesSolid: SubmitShellOptions,
  ): Promise<void> {
    const addSolid = propertiesSolid.onAdd ?? ((): void => undefined),
      closeSolid = propertiesSolid.onClose ?? ((): void => undefined);
    propertiesSolid.setBusy(true);
    propertiesSolid.setError("");
    try {
      await addSolid(propertiesSolid.entries);
      closeSolid();
    } catch (submitErrorSolid) {
      propertiesSolid.setError(resolveSubmitErrorSolid(submitErrorSolid));
      propertiesSolid.setBusy(false);
    }
  },
  createInitialCatalogShellFieldsSolid =
    function createInitialCatalogShellFieldsSolid(
      entrySolid: DomainTypes.CatalogEntry | undefined,
    ): CatalogShellFieldValues {
      return {
        catalogs: entrySolid?.catalog_number ?? "",
        denomination: entrySolid?.denomination ?? "",
        issueDate: entrySolid?.issue_date ?? "",
        notes: entrySolid?.notes ?? "",
        source: entrySolid?.source ?? "",
      };
    },
  updateCatalogShellFieldSolid = function updateCatalogShellFieldSolid(
    setFieldsSolid: CatalogShellFieldSetter,
    fieldNameSolid: keyof CatalogShellFieldValues,
    valueSolid: string,
  ): void {
    setFieldsSolid((currentSolid) => ({
      ...currentSolid,
      [fieldNameSolid]: valueSolid,
    }));
  },
  createCatalogShellFieldHandlerSolid =
    function createCatalogShellFieldHandlerSolid(
      setFieldsSolid: CatalogShellFieldSetter,
      fieldNameSolid: keyof CatalogShellFieldValues,
    ): (valueSolid: string) => void {
      return function handleCatalogFieldChangeSolid(valueSolid): void {
        updateCatalogShellFieldSolid(
          setFieldsSolid,
          fieldNameSolid,
          valueSolid,
        );
      };
    },
  createCatalogShellFieldHandlersSolid =
    function createCatalogShellFieldHandlersSolid(
      setFieldsSolid: CatalogShellFieldSetter,
    ): CatalogShellFieldHandlers {
      return {
        onCatalogsChange: createCatalogShellFieldHandlerSolid(
          setFieldsSolid,
          "catalogs",
        ),
        onDenominationChange: createCatalogShellFieldHandlerSolid(
          setFieldsSolid,
          "denomination",
        ),
        onIssueDateChange: createCatalogShellFieldHandlerSolid(
          setFieldsSolid,
          "issueDate",
        ),
        onNotesChange: createCatalogShellFieldHandlerSolid(
          setFieldsSolid,
          "notes",
        ),
        onSourceChange: createCatalogShellFieldHandlerSolid(
          setFieldsSolid,
          "source",
        ),
      };
    },
  useCatalogShellFieldsSolid = function useCatalogShellFieldsSolid(
    entrySolid: DomainTypes.CatalogEntry | undefined,
  ): CatalogShellFieldsState {
    const [fieldsSignal, setFieldsSignal] =
        createSignal<CatalogShellFieldValues>(
          createInitialCatalogShellFieldsSolid(entrySolid),
        ),
      setFields: CatalogShellFieldSetter = function setFields(
        updateSolid,
      ): void {
        if (typeof updateSolid === "function") {
          setFieldsSignal((currentSolid) => updateSolid(currentSolid));
          return;
        }
        setFieldsSignal(updateSolid);
      },
      firstFieldReference: LockedReferenceObject<LockedHTMLInputElement | null> =
        { current: null },
      isEditingSolid = entrySolid !== undefined,
      catalogNumbersSolid = createMemo((): readonly string[] =>
        resolveCatalogNumbersSolid(isEditingSolid, fieldsSignal().catalogs),
      ),
      entryCountSolid = createMemo((): number => catalogNumbersSolid().length),
      handlersSolid = createCatalogShellFieldHandlersSolid(setFields);
    return {
      get catalogs(): string {
        return fieldsSignal().catalogs;
      },
      get catalogNumbers(): readonly string[] {
        return catalogNumbersSolid();
      },
      get denomination(): string {
        return fieldsSignal().denomination;
      },
      get entryCount(): number {
        return entryCountSolid();
      },
      firstFieldReference,
      get isEditing(): boolean {
        return isEditingSolid;
      },
      get issueDate(): string {
        return fieldsSignal().issueDate;
      },
      get notes(): string {
        return fieldsSignal().notes;
      },
      onCatalogsChange: handlersSolid.onCatalogsChange,
      onDenominationChange: handlersSolid.onDenominationChange,
      onIssueDateChange: handlersSolid.onIssueDateChange,
      onNotesChange: handlersSolid.onNotesChange,
      onSourceChange: handlersSolid.onSourceChange,
      get source(): string {
        return fieldsSignal().source;
      },
    };
  },
  useCatalogShellBusyStateSolid =
    function useCatalogShellBusyStateSolid(): CatalogShellBusyState {
      const [busySignal, setBusy] = createSignal(false),
        [errorSignal, setError] = createSignal("");
      return {
        get busy(): boolean {
          return busySignal();
        },
        get error(): string {
          return errorSignal();
        },
        setBusy,
        setError,
      };
    },
  createCatalogShellPreviewSolid = function createCatalogShellPreviewSolid(
    fieldsSolid: CatalogShellFieldsState,
  ): DomainTypes.CatalogEntry {
    return normalizeCatalogEntrySolid({
      catalog_number: fieldsSolid.catalogNumbers[0] ?? "",
      denomination: fieldsSolid.denomination,
      issue_date: fieldsSolid.issueDate,
      notes: fieldsSolid.notes,
      source: fieldsSolid.source,
    });
  },
  buildShellEntryOptionsSolid = function buildShellEntryOptionsSolid(
    fieldsSolid: CatalogShellFieldsState,
  ): ShellEntryOptions {
    return {
      catalogNumbers: fieldsSolid.catalogNumbers,
      denomination: fieldsSolid.denomination,
      editing: fieldsSolid.isEditing,
      issueDate: fieldsSolid.issueDate,
      notes: fieldsSolid.notes,
      source: fieldsSolid.source,
    };
  },
  createCatalogShellSubmitHandlerSolid =
    function createCatalogShellSubmitHandlerSolid(
      propertiesSolid: ShowcaseCatalogShellFormProperties,
      fieldsSolid: CatalogShellFieldsState,
      busyStateSolid: CatalogShellBusyState,
    ): (eventSolid: LockedDOMFormEvent) => Promise<void> {
      return async function handleCatalogShellSubmitSolid(
        eventSolid,
      ): Promise<void> {
        eventSolid.preventDefault();
        if (fieldsSolid.entryCount === 0 || busyStateSolid.busy) {
          return;
        }
        await submitShellEntriesSolid({
          entries: buildShellEntriesSolid(
            buildShellEntryOptionsSolid(fieldsSolid),
          ),
          onAdd: propertiesSolid.onAdd,
          onClose: propertiesSolid.onClose,
          setBusy: busyStateSolid.setBusy,
          setError: busyStateSolid.setError,
        });
      };
    },
  useCatalogShellStatusSolid = function useCatalogShellStatusSolid(
    propertiesSolid: ShowcaseCatalogShellFormProperties,
    fieldsSolid: CatalogShellFieldsState,
  ): CatalogShellStatusState {
    const busyStateSolid = useCatalogShellBusyStateSolid(),
      previewSolid = createMemo((): DomainTypes.CatalogEntry =>
        createCatalogShellPreviewSolid(fieldsSolid),
      ),
      previewIdentitySolid = createMemo((): string =>
        catalogEntryIdentitySolid(previewSolid()),
      ),
      canSubmitSolid = (): boolean =>
        fieldsSolid.entryCount > 0 && !busyStateSolid.busy,
      submitSolid = createCatalogShellSubmitHandlerSolid(
        propertiesSolid,
        fieldsSolid,
        busyStateSolid,
      );
    return {
      get busy(): boolean {
        return busyStateSolid.busy;
      },
      get canSubmit(): boolean {
        return canSubmitSolid();
      },
      get error(): string {
        return busyStateSolid.error;
      },
      get preview(): DomainTypes.CatalogEntry {
        return previewSolid();
      },
      get previewIdentity(): string {
        return previewIdentitySolid();
      },
      submit: submitSolid,
    };
  },
  catalogShellFormStateModuleSolid = {
    useCatalogShellFields: useCatalogShellFieldsSolid,
    useCatalogShellStatus: useCatalogShellStatusSolid,
  };

export default catalogShellFormStateModuleSolid;
