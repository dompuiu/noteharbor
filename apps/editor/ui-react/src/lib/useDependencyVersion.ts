import { useState } from "react";

function sameDependencies(
  a: readonly unknown[],
  b: readonly unknown[],
): boolean {
  return (
    a.length === b.length &&
    a.every((value, index) => Object.is(value, b[index]))
  );
}

// Bumps a render version whenever the named dependencies change, replacing an
// effect that mirrored them into state. Callers push the version into the
// dependencies of the measurement effect they want re-run.
export function useDependencyVersion(dependencies: readonly unknown[]): number {
  const [snapshot, setSnapshot] = useState(dependencies);
  const [version, setVersion] = useState(0);

  if (!sameDependencies(snapshot, dependencies)) {
    setSnapshot(dependencies);
    setVersion((current) => current + 1);
  }

  return version;
}
