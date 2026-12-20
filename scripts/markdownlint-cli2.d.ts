// `markdownlint-cli2` ships no type declarations; declare the one entry point
// `scripts/check-docs.js` imports.
declare module "markdownlint-cli2" {
  export function main(options: Record<string, unknown>): Promise<number>;
}
