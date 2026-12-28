// The table view's shared shapes. They live here rather than beside the
// Component so the lib hooks can use them without importing a component back
// Into the lib, which would make the two folders depend on each other.
// The namespace itself lives in locked-dom.d.ts so type-only modules can keep
// Their default namespace shape without declaring a namespace in an ES module.
export default TableViewTypes;
