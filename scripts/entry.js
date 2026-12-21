import { realpathSync } from "node:fs";

/**
 * @param {string | undefined} file
 * @returns {string}
 */
const entryPath = function entryPath(file) {
  if (!file) {
    return "";
  }
  return realpathSync(file);
};

export default entryPath;
