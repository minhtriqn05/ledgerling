import mongoose from "mongoose";
import Transaction from "./Transaction.ts";

// Every tag the user has used, with how many transactions carry it. Most used first, then A to Z.
export const listTags = (userId: string): Promise<{ tag: string; count: number }[]> =>
  Transaction.aggregate([
    { $match: { userId: new mongoose.Types.ObjectId(userId) } },
    { $unwind: "$tags" },
    { $group: { _id: "$tags", count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } },
    { $project: { _id: 0, tag: "$_id", count: 1 } },
  ]);
