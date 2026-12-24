interface MockCollections {
  readonly collections: readonly {
    readonly id: number;
    readonly is_default: number;
    readonly name: string;
    readonly note_count: number;
  }[];
}

const useCollections = function useCollections(): MockCollections {
    const returnValue = {
      collections: [
        { id: 1, is_default: 1, name: "Default", note_count: 3 },
        { id: 2, is_default: 0, name: "Archive", note_count: 0 },
      ],
    };
    return returnValue;
  },
  collectionsModule = {
    default: {
      useCollections,
    },
  };

export default collectionsModule;
