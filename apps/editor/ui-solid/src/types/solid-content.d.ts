// Solid JSX elements are mutable objects and arrays; props expose a deeply
// Read-only view so parameter contracts stay readonly.
type ReadonlyContent =
  | string
  | number
  | boolean
  | Readonly<object>
  | readonly ReadonlyContent[]
  | null
  | undefined;
