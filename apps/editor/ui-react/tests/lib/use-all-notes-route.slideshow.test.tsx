import { describe, expect, test } from "vitest";
import slideshowScenariosModule from "./use-all-notes-route.slideshow.scenarios";

const { slideshowCases } = slideshowScenariosModule;

describe("useAllNotesRoute slideshow and previews", () => {
  test.each(slideshowCases)("%s", (_title, runScenario) => {
    expect.hasAssertions();

    runScenario();
  });
});
