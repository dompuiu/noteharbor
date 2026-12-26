"use no memo";

import type { JSX } from "react";
import ShowcaseScreenLayers from "./showcase-screen-layers";
import ShowcaseScreenStage from "./showcase-screen-stage";
import showcaseScreenProperties from "./showcase-screen-properties";
import useShowcaseScreenModel from "./showcase-screen-hooks-work";

// One showcase, one always-editable canvas. Adds, renames, removals, and drag
// Reorders write immediately (with a toast when a write fails); there is no
// Draft, Save, Cancel, or separate edit route. A Catalog shell is a planned
// Card: it carries its catalog metadata and notes only and becomes a real note
// In place when the collector picks one.
const {
    layerModelProperties,
    layerUiProperties,
    stageLayoutProperties,
    stageModelProperties,
  } = showcaseScreenProperties,
  createSectionReferenceSetter = function createSectionReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLElement | null>,
  ): (element: LockedHTMLElement | null) => void {
    return (element): void => {
      Reflect.set(reference, "current", element);
    };
  },
  ShowcaseScreen = function ShowcaseScreen(): JSX.Element {
    const model = useShowcaseScreenModel();
    return (
      <section
        className="screen-stack showcase-screen"
        ref={createSectionReferenceSetter(model.base.layout.sectionReference)}
      >
        <ShowcaseScreenStage
          {...stageModelProperties(model)}
          {...stageLayoutProperties(model)}
        />
        <ShowcaseScreenLayers
          {...layerModelProperties(model)}
          {...layerUiProperties(model)}
        />
      </section>
    );
  };

export default ShowcaseScreen;
