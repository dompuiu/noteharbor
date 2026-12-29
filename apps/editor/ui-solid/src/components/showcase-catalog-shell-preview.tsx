/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports -- Catalog shell preview keeps the placeholder card and count summary together. */
import type { JSX } from "@solidjs/web";
import showcaseTreeModule from "../lib/showcase-tree";
import type DomainTypes from "../types/domain";
import ShowcaseCardNotes from "./showcase-card-notes";
import ShowcaseCatalogWell from "./showcase-catalog-well";

interface CatalogPreviewCardProperties {
  readonly caption: string;
  readonly notes: string;
  readonly previewIdentity: string;
}

interface CatalogPreviewColumnProperties {
  readonly editing: boolean;
  readonly entryCount: number;
  readonly parentLabel: string;
  readonly preview: DomainTypes.CatalogEntry;
  readonly previewIdentity: string;
}

const { catalogEntryCaption } = showcaseTreeModule,
  placeholderWordSolid = function placeholderWordSolid(count: number): string {
    if (count === 1) {
      return "placeholder";
    }
    return "placeholders";
  },
  resolveSummaryTextSolid = function resolveSummaryTextSolid(properties: {
    readonly editing: boolean;
    readonly entryCount: number;
    readonly parentLabel: string;
    readonly previewIdentity: string;
  }): string {
    if (properties.editing) {
      return `Updates ${properties.previewIdentity}.`;
    }
    return `${properties.entryCount} ${placeholderWordSolid(properties.entryCount)} will be added to ${properties.parentLabel}.`;
  },
  resolveSubmitButtonLabel = function resolveSubmitButtonLabel(
    isEditing: boolean,
    entryCount: number,
    submitLabel: string,
  ): string {
    if (isEditing) {
      return "Save details";
    }
    if (entryCount) {
      return `Add ${entryCount} ${placeholderWordSolid(entryCount)}`;
    }
    return submitLabel;
  },
  CatalogPreviewCardSolid = function CatalogPreviewCardSolid(
    properties: CatalogPreviewCardProperties,
  ): JSX.Element {
    return (
      <div class="showcase-entry-preview-card">
        <ShowcaseCatalogWell identity={properties.previewIdentity} />
        <span class="showcase-card-caption-row">
          <span class="showcase-card-caption">{properties.caption}</span>
        </span>
        <ShowcaseCardNotes text={properties.notes} />
        <span class="showcase-catalog-foot">
          <span>Replace with a note</span>
          <span aria-hidden="true" class="showcase-catalog-arrow">
            →
          </span>
        </span>
      </div>
    );
  },
  CatalogPreviewSummarySolid = function CatalogPreviewSummarySolid(
    properties: CatalogPreviewColumnProperties,
  ): JSX.Element {
    return (
      <p aria-live="polite" class="muted showcase-entry-count">
        {resolveSummaryTextSolid({
          editing: properties.editing,
          entryCount: properties.entryCount,
          parentLabel: properties.parentLabel,
          previewIdentity: properties.previewIdentity,
        })}
      </p>
    );
  },
  CatalogPreviewColumn = function CatalogPreviewColumn(
    properties: CatalogPreviewColumnProperties,
  ): JSX.Element {
    return (
      <div class="showcase-entry-preview">
        <p class="muted showcase-entry-preview-label">Placeholder preview</p>
        <CatalogPreviewCardSolid
          caption={catalogEntryCaption({ entry: properties.preview })}
          notes={properties.preview.notes}
          previewIdentity={properties.previewIdentity}
        />
        <CatalogPreviewSummarySolid
          editing={properties.editing}
          entryCount={properties.entryCount}
          parentLabel={properties.parentLabel}
          preview={properties.preview}
          previewIdentity={properties.previewIdentity}
        />
      </div>
    );
  },
  showcaseCatalogShellPreviewModuleSolid = {
    CatalogPreviewColumn,
    resolveSubmitButtonLabel,
  };

export default showcaseCatalogShellPreviewModuleSolid;
