// Shared tar and assertion helpers for the sccache setup tests.
//
// Tests use a synthetic archive and temp binary path, so they never touch the
// Network or the real user cache.
import { accessSync, constants, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { expect } from "vitest";
import { gzipSync } from "node:zlib";

/** @typedef {import("../setup-sccache.js").ReadonlyBuffer} ReadonlyBuffer */
/** @typedef {{ readonly write: ((value: string) => number) & ((value: string, offset: number, length: number, encoding?: BufferEncoding) => number) }} MutableBuffer */

const TAR_BLOCK_SIZE = 512,
  TAR_NAME_LENGTH = 100,
  TAR_PERMISSION_OFFSET = 100,
  TAR_UID_OFFSET = 108,
  TAR_GID_OFFSET = 116,
  TAR_OCTAL_FIELD_LENGTH = 8,
  TAR_SIZE_OFFSET = 124,
  TAR_NUMERIC_FIELD_LENGTH = 12,
  TAR_SIZE_DIGITS = 11,
  TAR_MTIME_OFFSET = 136,
  TAR_CHECKSUM_OFFSET = 148,
  TAR_CHECKSUM_DIGITS = 6,
  TAR_TYPE_OFFSET = 156,
  TAR_MAGIC_OFFSET = 257,
  TAR_MAGIC_LENGTH = 6,
  TAR_VERSION_OFFSET = 263,
  TAR_VERSION_LENGTH = 2,
  TAR_OCTAL_RADIX = 8,
  TAR_END_ARCHIVE_BYTES = 1024,
  {
    assertDownloadedBinary,
    bufferFromBytes,
    paddedBody,
    requireRelease,
    sha256,
    tarChecksum,
    tarEntry,
    tarGz,
    writeTarChecksum,
    writeTarField,
    writeTarHeaderFields,
    writeTarHeaderOwnership,
    writeTarMeta,
  } = {
    /**
    @param {{ readonly binary: string, readonly logs: readonly string[], readonly release: { readonly asset: string, readonly binary: string, readonly sha256: string, readonly url: string }, readonly requested: string | undefined, readonly result: string | undefined }} context
    @returns {void}
    */
    assertDownloadedBinary: ({ binary, logs, release, requested, result }) => {
      expect(result).toBe(binary);
      expect(requested).toBe(release.url);
      expect(readFileSync(binary, "utf8")).toBe("#!/bin/sh\n");
      expect(logs[0]).toMatch(/downloading sccache 0\.21\.0/);

      if (process.platform !== "win32") {
        expect(() => {
          accessSync(binary, constants.X_OK);
        }).not.toThrow();
      }
    },
    /**
    @param {ReadonlyBuffer} contents
    @returns {Buffer}
    */
    bufferFromBytes: (contents) => {
      const buffer = Buffer.alloc(contents.length);
      for (let index = 0; index < contents.length; index += 1) {
        const byte = contents.at(index);
        if (byte !== undefined) {
          buffer[index] = byte;
        }
      }
      return buffer;
    },
    /**
    @param {ReadonlyBuffer} contents
    @returns {Buffer}
    */
    paddedBody: (contents) => {
      const body = Buffer.alloc(
        Math.ceil(contents.length / TAR_BLOCK_SIZE) * TAR_BLOCK_SIZE,
      );
      for (let index = 0; index < contents.length; index += 1) {
        const byte = contents.at(index);
        if (byte !== undefined) {
          body[index] = byte;
        }
      }
      return body;
    },
    /**
    @param {{ readonly asset: string, readonly binary: string, readonly sha256: string, readonly url: string } | undefined} release
    @returns {{ readonly asset: string, readonly binary: string, readonly sha256: string, readonly url: string }}
    */
    requireRelease: (release) => {
      if (release === undefined) {
        throw new Error("expected supported sccache releases");
      }
      return release;
    },
    /**
    @param {ReadonlyBuffer} buffer
    @returns {string}
    */
    sha256: (buffer) =>
      createHash("sha256").update(bufferFromBytes(buffer)).digest("hex"),
    /**
    @param {ReadonlyBuffer} header
    @returns {number}
    */
    tarChecksum: (header) => {
      let sum = 0;
      for (let index = 0; index < header.length; index += 1) {
        const byte = header.at(index);
        if (byte !== undefined) {
          sum += byte;
        }
      }
      return sum;
    },
    /**
    @param {string} name
    @param {ReadonlyBuffer} contents
    @returns {Buffer}
    */
    tarEntry: (name, contents) => {
      const header = Buffer.alloc(TAR_BLOCK_SIZE),
        body = paddedBody(contents);
      writeTarField(header, { length: TAR_NAME_LENGTH, offset: 0 }, name);
      writeTarHeaderFields(header, contents);
      writeTarMeta(header);
      writeTarChecksum(header, tarChecksum(header));
      return Buffer.concat([header, body]);
    },
    /**
    @param {readonly ReadonlyBuffer[]} entries
    @returns {Buffer}
    */
    tarGz: (entries) => {
      const returnValue = gzipSync(
        Buffer.concat([
          ...entries.map((entry) => bufferFromBytes(entry)),
          Buffer.alloc(TAR_END_ARCHIVE_BYTES),
        ]),
      );
      return returnValue;
    },
    /**
    @param {MutableBuffer} header
    @param {number} sum
    @returns {void}
    */
    writeTarChecksum: (header, sum) => {
      writeTarField(
        header,
        { length: TAR_OCTAL_FIELD_LENGTH, offset: TAR_CHECKSUM_OFFSET },
        `${sum.toString(TAR_OCTAL_RADIX).padStart(TAR_CHECKSUM_DIGITS, "0")}\0 `,
      );
    },
    /**
    @param {MutableBuffer} header
    @param {{ readonly length: number, readonly offset: number }} field
    @param {string} value
    @returns {void}
    */
    writeTarField: (header, { offset, length }, value) => {
      header.write(value, offset, length, "utf8");
    },
    /**
    @param {MutableBuffer} header
    @param {ReadonlyBuffer} contents
    @returns {void}
    */
    writeTarHeaderFields: (header, contents) => {
      writeTarHeaderOwnership(header);
      writeTarField(
        header,
        { length: TAR_NUMERIC_FIELD_LENGTH, offset: TAR_SIZE_OFFSET },
        `${contents.length.toString(TAR_OCTAL_RADIX).padStart(TAR_SIZE_DIGITS, "0")}\0`,
      );
      writeTarField(
        header,
        { length: TAR_NUMERIC_FIELD_LENGTH, offset: TAR_MTIME_OFFSET },
        "00000000000\0",
      );
      const spaces = " ".repeat(TAR_TYPE_OFFSET - TAR_CHECKSUM_OFFSET);
      header.write(spaces, TAR_CHECKSUM_OFFSET, spaces.length, "utf8");
      writeTarField(header, { length: 1, offset: TAR_TYPE_OFFSET }, "0");
    },
    /**
    @param {MutableBuffer} header
    @returns {void}
    */
    writeTarHeaderOwnership: (header) => {
      writeTarField(
        header,
        { length: TAR_OCTAL_FIELD_LENGTH, offset: TAR_PERMISSION_OFFSET },
        "0000755\0",
      );
      writeTarField(
        header,
        { length: TAR_OCTAL_FIELD_LENGTH, offset: TAR_UID_OFFSET },
        "0000000\0",
      );
      writeTarField(
        header,
        { length: TAR_OCTAL_FIELD_LENGTH, offset: TAR_GID_OFFSET },
        "0000000\0",
      );
    },
    /**
    @param {MutableBuffer} header
    @returns {void}
    */
    writeTarMeta: (header) => {
      writeTarField(
        header,
        { length: TAR_MAGIC_LENGTH, offset: TAR_MAGIC_OFFSET },
        "ustar\0",
      );
      writeTarField(
        header,
        { length: TAR_VERSION_LENGTH, offset: TAR_VERSION_OFFSET },
        "00",
      );
    },
  },
  moduleExports = {
    assertDownloadedBinary,
    requireRelease,
    sha256,
    tarEntry,
    tarGz,
  };

export default moduleExports;
