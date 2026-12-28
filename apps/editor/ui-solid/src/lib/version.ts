/* global __APP_VERSION__ */
const APP_VERSION = (function resolveAppVersion(): string {
  if (typeof __APP_VERSION__ === "undefined") {
    return "dev";
  }
  return __APP_VERSION__;
})();

export default APP_VERSION;
