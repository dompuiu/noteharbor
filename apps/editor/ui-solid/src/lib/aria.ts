// Solid's JSX types require ARIA boolean attributes as the strings "true" and
// "false" rather than JavaScript booleans.
const ariaBoolean = function ariaBoolean(isTrue: boolean): "true" | "false" {
  if (isTrue) {
    return "true";
  }
  return "false";
};

export default ariaBoolean;
