import { z } from "zod";
import { idField } from "../../core/http/answers.ts";
import { OPENING_KINDS } from "./debtKinds.ts";

// What a transaction shows of the debt it belongs to. In a file of its own, because a debt shows its transactions too.
export const DebtSummary = z
  .strictObject({
    _id: idField,
    person: z.string().meta({ example: "Anh Nam" }),
    kind: z.enum(OPENING_KINDS).meta({ example: "borrow" }),
    dueDate: z.iso.datetime().nullable().meta({ example: "2027-03-01T05:00:00.000Z" }),
  })
  .meta({ id: "DebtSummary" });
