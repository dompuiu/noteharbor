// Exercise the `--small` Tauri build option and its Cargo profile overrides.
import { describe, expect, test } from "vitest";
import smallBuild from "../../apps/editor/desktop-tauri/scripts/small-build.mjs";

/** @typedef {{ readonly arguments_: readonly string[], readonly expected: { readonly arguments_: readonly string[], readonly small: boolean }, readonly title: string }} OptionCase */

const { extractSmallOption, SMALL_BUILD_ENV } = smallBuild,
  optionCases = /** @type {readonly OptionCase[]} */ ([
    {
      arguments_: ["build", "--bundles", "nsis"],
      expected: { arguments_: ["build", "--bundles", "nsis"], small: false },
      title: "leaves arguments alone when --small is absent",
    },
    {
      arguments_: ["build", "--bundles", "nsis", "--small"],
      expected: { arguments_: ["build", "--bundles", "nsis"], small: true },
      title: "strips --small and flags the small build",
    },
  ]);

describe("small Tauri build option", () => {
  test.each(optionCases)("$title", ({ arguments_, expected }) => {
    expect.hasAssertions();
    expect(extractSmallOption(arguments_)).toStrictEqual(expected);
  });

  test("requests a size-focused release profile", () => {
    expect.hasAssertions();
    expect(SMALL_BUILD_ENV).toStrictEqual({
      CARGO_PROFILE_RELEASE_LTO: "thin",
      CARGO_PROFILE_RELEASE_OPT_LEVEL: "s",
      CARGO_PROFILE_RELEASE_PANIC: "abort",
      CARGO_PROFILE_RELEASE_STRIP: "true",
    });
  });
});
