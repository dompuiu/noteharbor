// All gate-drill cases in hook order.
import rustCases from "./gate-drill-cases-rust.js";
import toolsCases from "./gate-drill-cases-tools.js";

/** @typedef {import("./gate-drill-model.js").DrillCase} DrillCase */

const CASES = /** @type {readonly DrillCase[]} */ ([
  ...rustCases,
  ...toolsCases,
]);

export default CASES;
