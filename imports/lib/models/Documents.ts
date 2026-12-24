import { z } from "zod";
import { foreignKey, nonEmptyString } from "../typedModel/customTypes";
import type { ModelType } from "../typedModel/Model";
import SoftDeletedModel from "../typedModel/SoftDeletedModel";
import withCommon from "../typedModel/withCommon";

const DocumentSchema = withCommon(
  z
    .object({
      hunt: foreignKey,
      puzzle: foreignKey,
    })
    .and(
      z.discriminatedUnion("provider", [
        z.object({
          provider: z.literal("google"),
          value: z.object({
            type: z.enum(["spreadsheet", "document"]),
            id: nonEmptyString,
            resourceKey: nonEmptyString.optional(),
            folder: nonEmptyString.optional(),
          }),
        }),
      ]),
    ),
);

const Documents = new SoftDeletedModel("jr_documents", DocumentSchema);
Documents.addIndex({ deleted: 1, puzzle: 1 });
Documents.addIndex({ "value.id": 1 });
Documents.addIndex({ hunt: 1 });
export type DocumentType = ModelType<typeof Documents>;

export default Documents;
