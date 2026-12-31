// Optional `--small` build mode: trades build time and some runtime speed for a
// smaller desktop binary. Thin LTO already optimizes across crates, so
// codegen-units stays at Cargo's default for parallel compilation.

/**
@typedef {{ readonly arguments_: readonly string[], readonly small: boolean }} ExtractedSmallOption
*/

const smallBuild = {
  /** @type {Readonly<Record<string, string>>} */
  SMALL_BUILD_ENV: {
    CARGO_PROFILE_RELEASE_LTO: "thin",
    CARGO_PROFILE_RELEASE_OPT_LEVEL: "s",
    CARGO_PROFILE_RELEASE_PANIC: "abort",
    CARGO_PROFILE_RELEASE_STRIP: "true",
  },
  /**
  @param {readonly string[]} arguments_
  @returns {ExtractedSmallOption}
  */
  extractSmallOption: (arguments_) => ({
    arguments_: arguments_.filter((argument) => argument !== "--small"),
    small: arguments_.includes("--small"),
  }),
};

export default smallBuild;
