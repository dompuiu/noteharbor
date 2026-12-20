// The editor app version, baked in at build time from `package.json` via the
// `__APP_VERSION__` define in vite.config.js. Falls back to "dev" outside a
// Vite build (plain node imports).
/* global __APP_VERSION__ */
import chooseLazy from "./choose-lazy";

const APP_VERSION = chooseLazy(
  typeof __APP_VERSION__ !== "undefined",
  () => __APP_VERSION__,
  () => "dev",
);

export default APP_VERSION;
