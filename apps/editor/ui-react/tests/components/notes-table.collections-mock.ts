interface MockCollections {
  readonly collections: readonly {
    readonly id: number;
    readonly is_default: number;
    readonly name: string;
  }[];
}

const useCollections = function useCollections(): MockCollections {
    const returnValue = {
      collections: [
        { id: 1, is_default: 1, name: "Test" },
        { id: 2, is_default: 0, name: "Other" },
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
