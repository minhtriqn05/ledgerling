import Transaction from "../models/Transaction.js";
import { toObjectId } from "../utils/aggregation.js";

// Every tag the user has used, with how many transactions carry it. Most used first, then A to Z.
export async function listTags(userId) {
  return Transaction.aggregate([
    { $match: { userId: toObjectId(userId) } },
    { $unwind: "$tags" },
    { $group: { _id: "$tags", count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } },
    { $project: { _id: 0, tag: "$_id", count: 1 } },
  ]);
}
