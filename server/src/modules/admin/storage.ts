import mongoose from "mongoose";
import { createMemory } from "../../core/memory.ts";

// How full the database is. The free one holds half a gigabyte: the documents and their indexes, as they are before they are packed.
const LIMIT_BYTES = 500 * 1000 * 1000;
// From here on nobody new comes in, so there is room left for those who already keep their book here
const FULL_PERCENT = 80;

const TEN_MINUTES = 10 * 60 * 1000;
export const sizes = createMemory<number>(TEN_MINUTES);

export const database = {
  async size() {
    const { dataSize, indexSize } = await mongoose.connection.db!.stats();
    return Number(dataSize) + Number(indexSize);
  },
};

export async function storage() {
  const used = await sizes.get("size", database.size);
  const percent = Math.min(100, Math.round((used / LIMIT_BYTES) * 100));
  return { used, limit: LIMIT_BYTES, percent, full: percent >= FULL_PERCENT };
}
