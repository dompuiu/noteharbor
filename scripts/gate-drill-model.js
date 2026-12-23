// Shared gate-drill case types and source mutation helpers.
/** @typedef {{ readonly name: string, readonly gate: string, readonly deps: string | undefined, readonly install?: string, readonly expect: string, readonly expected?: string, readonly file: string, readonly mutate: (source: string) => string, readonly breaks: string }} DrillCase */
/** @typedef {{ readonly case: string, readonly file: string, readonly original: string, readonly head: string }} DrillState */

const { duplicateRustBlock, duplicateRustTest, replaceFirst, rustCaseTest } = {
    /**
    @param {string} source
    @param {string} name
    @returns {string}
    */
    duplicateRustBlock: (source, name) => {
      const startAnchor = `#[tokio::test]\nasync fn ${name}() {`,
        start = source.indexOf(startAnchor),
        end = source.indexOf("\n}\n", start);
      if (start === -1) {
        throw new Error(`anchor not found: ${startAnchor}`);
      }
      if (end === -1) {
        throw new Error(`end of ${name} not found`);
      }
      return source.slice(start, end + "\n}".length);
    },
    /**
    @param {string} source
    @param {string} name
    @returns {string}
    */
    duplicateRustTest: (source, name) => {
      const block = duplicateRustBlock(source, name),
        copy = replaceFirst(
          block,
          `async fn ${name}()`,
          "async fn gate_drill_duplicate_http_error()",
        );
      return `${source}\n${copy}\n`;
    },
    /**
    @param {string} source
    @param {string} anchor
    @param {string} next
    @returns {string}
    */
    replaceFirst: (source, anchor, next) => {
      const at = source.indexOf(anchor);
      if (at === -1) {
        throw new Error(`anchor not found: ${JSON.stringify(anchor)}`);
      }
      return source.slice(0, at) + next + source.slice(at + anchor.length);
    },
    /**
    @param {string} snippet
    @returns {(source: string) => string}
    */
    rustCaseTest: (snippet) => (source) => source + snippet,
  },
  moduleExports = {
    duplicateRustBlock,
    duplicateRustTest,
    replaceFirst,
    rustCaseTest,
  };

export default moduleExports;
