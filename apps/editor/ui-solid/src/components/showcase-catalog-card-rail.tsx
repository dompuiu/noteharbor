/* oxlint-disable eslint/sort-imports -- Catalog rail composes the identity column, notes, and grade lines for both card layouts. */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type CatalogCardImage from "./showcase-catalog-card-image";
import type CatalogGradeValue from "./showcase-catalog-card-grade-value";
import ShowcaseCardNotes from "./showcase-card-notes";
import ShowcaseCatalogWell from "./showcase-catalog-well";
import showcaseCatalogCardParts from "./showcase-catalog-card-parts";

interface UnseenCatalogRailBodyProperties {
  readonly code: string;
  readonly date: string;
  readonly denomination: string;
  readonly grip: ReadonlyContent;
  readonly notesDescriptionId: string | undefined;
  readonly placeholderNotes: string;
}

interface CatalogRailBodyProperties {
  readonly backPath: string | undefined;
  readonly code: string;
  readonly date: string;
  readonly denomination: string;
  readonly grade: CatalogGradeValue | undefined;
  readonly grip: ReadonlyContent;
  readonly image: CatalogCardImage | undefined;
  readonly label: string;
  readonly notes: string;
  readonly notesDescriptionId: string | undefined;
  readonly onFlipToggle: (isViaPointer: boolean) => void;
  readonly showFlip: boolean;
  readonly swapped: boolean;
}

interface CatalogRailDetailsProperties {
  readonly code: string;
  readonly date: string;
  readonly denomination: string;
  readonly grade: CatalogGradeValue | undefined;
  readonly grip: ReadonlyContent;
  readonly notes: string;
  readonly notesDescriptionId: string | undefined;
  readonly showEmptyNotice: boolean;
}

const { CardPhoto, CatalogGrade } = showcaseCatalogCardParts,
  CatalogRailDetailLine = function CatalogRailDetailLine(properties: {
    readonly elementClass: string;
    readonly value: string;
  }): JSX.Element {
    return (
      <Show when={properties.value.length > 0}>
        <span class={properties.elementClass}>{properties.value}</span>
      </Show>
    );
  },
  renderCatalogRailLineSolid = function renderCatalogRailLineSolid(
    elementClassSolid: string,
    valueSolid: string,
  ): JSX.Element {
    return (
      <CatalogRailDetailLine
        elementClass={elementClassSolid}
        value={valueSolid}
      />
    );
  },
  CatalogRailHeadingLines = function CatalogRailHeadingLines(properties: {
    readonly code: string;
    readonly date: string;
    readonly denomination: string;
  }): JSX.Element {
    return (
      <>
        {renderCatalogRailLineSolid("showcase-catalog-code", properties.code)}
        {renderCatalogRailLineSolid(
          "showcase-catalog-denom",
          properties.denomination,
        )}
        {renderCatalogRailLineSolid("showcase-catalog-date", properties.date)}
      </>
    );
  },
  CatalogRailHeading = function CatalogRailHeading(
    properties: CatalogRailDetailsProperties,
  ): JSX.Element {
    return (
      <>
        <span class="showcase-catalog-railtop">{properties.grip}</span>
        <span class="showcase-catalog-kicker">Catalog</span>
        <CatalogRailHeadingLines
          code={properties.code}
          date={properties.date}
          denomination={properties.denomination}
        />
      </>
    );
  },
  CatalogRailNotes = function CatalogRailNotes(
    properties: CatalogRailDetailsProperties,
  ): JSX.Element {
    return (
      <>
        <ShowcaseCardNotes
          id={properties.notesDescriptionId}
          layout="rail"
          text={properties.notes}
        />
        <CatalogGrade grade={properties.grade} layout="rail" />
        <Show when={properties.showEmptyNotice && !properties.notes}>
          <span class="showcase-catalog-empty">No specimen recorded yet.</span>
        </Show>
      </>
    );
  },
  CatalogRailDetails = function CatalogRailDetails(
    properties: CatalogRailDetailsProperties,
  ): JSX.Element {
    return (
      <span class="showcase-catalog-rail">
        <CatalogRailHeading {...properties} />
        <CatalogRailNotes {...properties} />
      </span>
    );
  },
  buildUnseenRailDetailsPropertiesSolid =
    function buildUnseenRailDetailsPropertiesSolid(
      propertiesSolid: UnseenCatalogRailBodyProperties,
    ): CatalogRailDetailsProperties {
      return {
        code: propertiesSolid.code,
        date: propertiesSolid.date,
        denomination: propertiesSolid.denomination,
        grade: undefined,
        grip: propertiesSolid.grip,
        notes: propertiesSolid.placeholderNotes,
        notesDescriptionId: propertiesSolid.notesDescriptionId,
        showEmptyNotice: true,
      };
    },
  UnseenCatalogRailBody = function UnseenCatalogRailBody(
    properties: UnseenCatalogRailBodyProperties,
  ): JSX.Element {
    const detailsSolid = (): CatalogRailDetailsProperties =>
      buildUnseenRailDetailsPropertiesSolid(properties);
    return (
      <span class="showcase-catalog-body">
        <span class="showcase-catalog-wellshot">
          <ShowcaseCatalogWell />
        </span>
        <CatalogRailDetails {...detailsSolid()} />
      </span>
    );
  },
  CatalogRailBody = function CatalogRailBody(
    properties: CatalogRailBodyProperties,
  ): JSX.Element {
    return (
      <span class="showcase-catalog-body">
        <CardPhoto
          backPath={properties.backPath}
          image={properties.image}
          label={properties.label}
          onFlipToggle={properties.onFlipToggle}
          showFlip={properties.showFlip}
          swapped={properties.swapped}
        />
        <CatalogRailDetails {...properties} showEmptyNotice={false} />
      </span>
    );
  },
  CatalogTopline = function CatalogTopline(properties: {
    readonly code: string;
    readonly grip: ReadonlyContent;
  }): JSX.Element {
    return (
      <span class="showcase-catalog-topline">
        {properties.grip}
        <Show when={Boolean(properties.code)}>
          <span class="showcase-catalog-code">{properties.code}</span>
        </Show>
      </span>
    );
  },
  CatalogWellshot = function CatalogWellshot(): JSX.Element {
    return (
      <span class="showcase-catalog-wellshot">
        <ShowcaseCatalogWell />
      </span>
    );
  },
  CatalogMetaLine = function CatalogMetaLine(properties: {
    readonly metaLine: string;
  }): JSX.Element {
    return (
      <span class="showcase-catalog-meta">
        <span class="showcase-catalog-line">{properties.metaLine}</span>
      </span>
    );
  },
  CatalogLabelMeta = function CatalogLabelMeta(properties: {
    readonly grade: CatalogGradeValue | undefined;
    readonly metaLine: string;
  }): JSX.Element {
    return (
      <span class="showcase-catalog-meta">
        <span class="showcase-catalog-line">{properties.metaLine}</span>
        <CatalogGrade grade={properties.grade} layout="labels" />
      </span>
    );
  },
  showcaseCatalogCardRail = {
    CatalogLabelMeta,
    CatalogMetaLine,
    CatalogRailBody,
    CatalogRailDetails,
    CatalogTopline,
    CatalogWellshot,
    UnseenCatalogRailBody,
  };

export default showcaseCatalogCardRail;
