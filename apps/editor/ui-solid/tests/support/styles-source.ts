import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const stylesSourceModule = (function loadStylesSource(): {
  STYLE_FILES: string[];
  styles: string;
} {
  const stylesDirection = path.join(process.cwd(), "src", "styles"),
    // The feature files concatenate in the order main.tsx imports them, so a
    // Static assertion searches the same cascade the app ships. Reading the order
    // From main.tsx keeps the two lists from drifting apart.
    main = readFileSync(path.join(process.cwd(), "src", "main.tsx"), "utf8"),
    STYLE_FILES = Array.from(
      main.matchAll(/^import ['"]\.\/styles\/(?<file>.+\.css)['"];$/gm),
      (match: readonly (string | undefined)[]) => match[1] ?? "",
    ),
    onDisk = readdirSync(stylesDirection).filter((file) =>
      file.endsWith(".css"),
    ),
    notImported = onDisk.filter((file) => !STYLE_FILES.includes(file)),
    missing = STYLE_FILES.filter((file) => !onDisk.includes(file));

  if (STYLE_FILES.length === 0) {
    throw new Error("Expected main.tsx to import the styles feature files");
  }

  if (notImported.length > 0 || missing.length > 0) {
    throw new Error(
      `src/styles and main.tsx disagree: not imported ${notImported.join(", ")}; missing ${missing.join(", ")}`,
    );
  }

  {
    const sources = STYLE_FILES.map((file) => {
        const source = readFileSync(path.join(stylesDirection, file), "utf8");

        if (!source.endsWith("\n")) {
          throw new Error(`Expected src/styles/${file} to end with a newline`);
        }

        return source;
      }),
      styles = sources.join("");

    return {
      STYLE_FILES,
      styles,
    };
  }
})();

export default stylesSourceModule;
