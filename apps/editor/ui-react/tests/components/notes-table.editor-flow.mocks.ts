import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import { vi } from "vitest";

const { makeCollection } = fixturesModule,
  apiMock = {
    default: {
      createNote: vi.fn(),
      deleteNote: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      moveNote: vi.fn(),
      reorderNotes: vi.fn(),
      scrapePreview: vi.fn(),
      updateNote: vi.fn(),
    },
  },
  collectionsMock = {
    default: {
      useCollections: (): { collections: DomainTypes.Collection[] } => {
        const returnValue = {
          collections: [makeCollection({ id: 1, name: "Test" })],
        };
        return returnValue;
      },
    },
  },
  mocks = { apiMock, collectionsMock };

export default mocks;
