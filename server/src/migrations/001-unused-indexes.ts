import mongoose from "mongoose";
import type { Migration } from "./migration.ts";

// Mongoose makes the indexes that a model asks for, but never removes one that no model asks for any more. Each of them takes
// room in a database of 512 MB and time in every write.
const extraIndexes = async () => {
  const found: { model: mongoose.Model<unknown>; names: string[] }[] = [];
  for (const model of Object.values(mongoose.models) as mongoose.Model<unknown>[]) {
    const { toDrop } = await model.diffIndexes();
    if (toDrop.length > 0) found.push({ model, names: toDrop });
  }
  return found;
};
const listOf = (found: Awaited<ReturnType<typeof extraIndexes>>) => found.map(({ model, names }) => `${model.collection.name}: ${names.join(", ")}`).join("\n");

export default {
  title: "Remove the indexes that nothing uses any more",
  async preview() {
    return listOf(await extraIndexes()) || "No index to remove";
  },
  async apply() {
    const found = await extraIndexes();
    for (const { model, names } of found) for (const name of names) await model.collection.dropIndex(name);
    return listOf(found) || "No index to remove";
  },
} satisfies Migration;
