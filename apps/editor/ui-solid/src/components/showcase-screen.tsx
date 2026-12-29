/* oxlint-disable typescript/prefer-readonly-parameter-types -- The showcase-screen module keeps the ported React structure and co-located handlers. */
import type { JSX } from "@solidjs/web";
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
    layerModelProperties: layerModelPropertiesSolid,
    layerUiProperties: layerUiPropertiesSolid,
    stageLayoutProperties: stageLayoutPropertiesSolid,
    stageModelProperties: stageModelPropertiesSolid,
  } = showcaseScreenProperties,
  createSectionReferenceSetterSolid =
    function createSectionReferenceSetterSolid(
      referenceSolid: LockedReferenceObject<LockedHTMLElement | null>,
    ): (elementSolid: LockedHTMLElement | null) => void {
      return (elementSolid): void => {
        Reflect.set(referenceSolid, "current", elementSolid);
      };
    },
  ShowcaseScreen = function ShowcaseScreen(): JSX.Element {
    const modelSolid = useShowcaseScreenModel();
    return (
      <section
        class="screen-stack showcase-screen"
        ref={createSectionReferenceSetterSolid(
          modelSolid.base.layout.sectionReference,
        )}
      >
        <ShowcaseScreenStage
          {...stageModelPropertiesSolid(modelSolid)}
          {...stageLayoutPropertiesSolid(modelSolid)}
        />
        <ShowcaseScreenLayers
          {...layerModelPropertiesSolid(modelSolid)}
          {...layerUiPropertiesSolid(modelSolid)}
        />
      </section>
    );
  };

export default ShowcaseScreen;
