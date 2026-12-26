// Connected nodes report FOLLOWING alone, or FOLLOWING with
// CONTAINED_BY when the later node is a descendant.
const hasFollowingPosition = function hasFollowingPosition(
    position: number,
  ): boolean {
    return (
      position === Node.DOCUMENT_POSITION_FOLLOWING ||
      position ===
        Node.DOCUMENT_POSITION_FOLLOWING + Node.DOCUMENT_POSITION_CONTAINED_BY
    );
  },
  documentPositionModule = {
    hasFollowingPosition,
  };

export default documentPositionModule;
