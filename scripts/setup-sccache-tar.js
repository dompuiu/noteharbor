// Read entries from a gzipped tar archive containing the sccache binary.
import { gunzipSync } from "node:zlib";

/** @typedef {{ readonly at: (index: number) => number | undefined, readonly indexOf: (value: number) => number, readonly length: number, readonly subarray: (start?: number, end?: number) => Buffer, readonly toString: (encoding?: BufferEncoding) => string }} ReadonlyBuffer */

const TAR_BLOCK_SIZE = 512,
  TAR_NAME_LENGTH = 100,
  TAR_PREFIX_OFFSET = 345,
  TAR_PREFIX_END = 500,
  TAR_SIZE_OFFSET = 124,
  TAR_SIZE_END = 136,
  TAR_TYPE_OFFSET = 156,
  {
    extractTarGzFile,
    findTarEntry,
    isEntryMatch,
    isZeroBlock,
    nextEntryOffset,
    parseTarHeader,
    readTarEntry,
    tarEntryType,
    tarString,
  } = {
    /**
    @param {ReadonlyBuffer} archive
    @param {string} filename
    @returns {Buffer}
    */
    extractTarGzFile: (archive, filename) => {
      const found = findTarEntry(gunzipSync(Buffer.from(archive)), filename);
      if (found) {
        return found;
      }
      throw new Error(`archive did not contain ${filename}`);
    },
    /**
    @param {ReadonlyBuffer} tar
    @param {string} filename
    @returns {Buffer | undefined}
    */
    findTarEntry: (tar, filename) => {
      let offset = 0;
      while (offset + TAR_BLOCK_SIZE <= tar.length) {
        const entry = readTarEntry(tar, offset, filename);
        if (entry === undefined) {
          return void 0;
        }
        if (entry.data) {
          return entry.data;
        }
        offset = entry.nextOffset;
      }
      return void 0;
    },
    /**
    @param {ReadonlyBuffer} header
    @param {string} fullName
    @param {string} filename
    @returns {boolean}
    */
    isEntryMatch: (header, fullName, filename) => {
      const isRegularFile = tarEntryType(header) === "0",
        isNamed = fullName === filename || fullName.endsWith(`/${filename}`);
      return isRegularFile && isNamed;
    },
    /**
    @param {ReadonlyBuffer} header
    @returns {boolean}
    */
    isZeroBlock: (header) => {
      for (let index = 0; index < TAR_BLOCK_SIZE; index += 1) {
        if (header.at(index) !== 0) {
          return false;
        }
      }
      return true;
    },
    /**
    @param {number} dataStart
    @param {number} size
    @returns {number}
    */
    nextEntryOffset: (dataStart, size) =>
      dataStart + Math.ceil(size / TAR_BLOCK_SIZE) * TAR_BLOCK_SIZE,
    /**
    @param {ReadonlyBuffer} header
    @returns {{ fullName: string, size: number }}
    */
    parseTarHeader: (header) => {
      const size = Number.parseInt(
        tarString(header, TAR_SIZE_OFFSET, TAR_SIZE_END).trim() || "0",
        8,
      );
      if (!Number.isFinite(size) || size < 0) {
        throw new Error("archive has an invalid tar entry size");
      }
      {
        const name = tarString(header, 0, TAR_NAME_LENGTH),
          prefix = tarString(header, TAR_PREFIX_OFFSET, TAR_PREFIX_END);
        if (prefix) {
          return { fullName: `${prefix}/${name}`, size };
        }
        return { fullName: name, size };
      }
    },
    /**
    @param {ReadonlyBuffer} tar
    @param {number} offset
    @param {string} filename
    @returns {{ data: Buffer | undefined, nextOffset: number } | undefined}
    */
    readTarEntry: (tar, offset, filename) => {
      const header = tar.subarray(offset, offset + TAR_BLOCK_SIZE),
        { fullName, size } = parseTarHeader(header);
      if (isZeroBlock(header)) {
        return void 0;
      }
      {
        const dataStart = offset + TAR_BLOCK_SIZE;
        if (isEntryMatch(header, fullName, filename)) {
          return {
            data: Buffer.from(tar.subarray(dataStart, dataStart + size)),
            nextOffset: dataStart,
          };
        }
        return {
          data: undefined,
          nextOffset: nextEntryOffset(dataStart, size),
        };
      }
    },
    /**
    @param {ReadonlyBuffer} header
    @returns {string}
    */
    tarEntryType: (header) => {
      const type = header.at(TAR_TYPE_OFFSET);
      if (type === undefined || type === 0) {
        return "0";
      }
      return String.fromCodePoint(type);
    },
    /**
    @param {ReadonlyBuffer} buffer
    @param {number} start
    @param {number} end
    @returns {string}
    */
    tarString: (buffer, start, end) => {
      const slice = buffer.subarray(start, end),
        zero = slice.indexOf(0);
      let endIndex = zero;
      if (zero === -1) {
        endIndex = slice.length;
      }
      return slice.subarray(0, endIndex).toString("utf8");
    },
  },
  moduleExports = {
    extractTarGzFile,
    findTarEntry,
    isZeroBlock,
    parseTarHeader,
    readTarEntry,
    tarEntryType,
    tarString,
  };

export default moduleExports;
