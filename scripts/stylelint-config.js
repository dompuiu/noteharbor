// Stylelint checks the stylesheets; Oxfmt remains the formatter.
// Rules that overlap Oxfmt or app conventions are disabled below with reasons.
// Stylesheet test contracts that Stylelint defaults would rewrite are pinned.
// Fix the CSS instead of adding an override.
const stylelintConfig = {
  extends: ["stylelint-config-standard"],
  rules: {
    // The app pins decimal alpha values in theme colors and tests.
    "alpha-value-notation": undefined,
    // Oxfmt owns blank lines, comment spacing, and declaration layout.
    "at-rule-empty-line-before": undefined,
    // The app pins comma color functions in theme tokens and tests.
    "color-function-alias-notation": undefined,
    "color-function-notation": undefined,
    // Six-digit theme hex values are pinned by tests and kept as written.
    "color-hex-length": undefined,
    // Oxfmt owns blank lines, comment spacing, and declaration layout.
    "comment-empty-line-before": undefined,
    "comment-whitespace-inside": undefined,
    "custom-property-empty-line-before": undefined,
    // Scroll tests pin separate axis longhands instead of folded shorthands.
    "declaration-block-no-redundant-longhand-properties": [
      true,
      {
        ignoreShorthands: ["overflow", "flex-flow", "place-items"],
      },
    ],
    // Oxfmt owns blank lines, comment spacing, and declaration layout.
    "declaration-empty-line-before": undefined,
    // Tests pin 0px var() fallbacks and WebKit mask and user-select prefixes.
    "length-zero-no-unit": [
      true,
      {
        ignore: ["custom-properties"],
        ignoreFunctions: ["var"],
      },
    ],
    // The stylesheet tests pin max-width queries instead of range context.
    "media-feature-range-notation": undefined,
    // Rules group by screen section; tests pin the cascade, not specificity.
    "no-descending-specificity": undefined,
    // WebKit still needs the prefixed mask-image and user-select fallbacks.
    "property-no-vendor-prefix": [
      true,
      {
        ignoreProperties: ["-webkit-mask-image", "-webkit-user-select"],
      },
    ],
    // Oxfmt owns blank lines, comment spacing, and declaration layout.
    "rule-empty-line-before": undefined,
    // UI classes use BEM (--), snake_case columns, and lowercase kebab names.
    "selector-class-pattern": "^[a-z][a-z0-9]*(?:[-_]{1,2}[a-z0-9]+)*$",
    // Tests pin chained :not() selectors instead of :not(a, b) lists.
    "selector-not-notation": undefined,
  },
};

export default stylelintConfig;
