import { vi } from "vitest";

// Mock MongoDB collections
export const mockCollection = {
  findOne: vi.fn(),
  find: vi.fn(),
  insertOne: vi.fn(),
  updateOne: vi.fn(),
  deleteOne: vi.fn(),
  countDocuments: vi.fn(),
  findOneAndUpdate: vi.fn(),
};

// Mock MongoDB database
export const mockDb = {
  collection: vi.fn(() => mockCollection),
};

// Mock PostgreSQL pool
export const mockPool = {
  query: vi.fn(),
  connect: vi.fn(),
  end: vi.fn(),
};

// Reset all mocks before each test
export function resetMocks(): void {
  vi.clearAllMocks();
}
