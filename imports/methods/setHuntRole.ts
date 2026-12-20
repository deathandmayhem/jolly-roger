import z from "zod";
import { ConfiguredPermissionLevelEnum } from "../lib/permissions";
import TypedMethod from "./TypedMethod";

export default new TypedMethod(
  "Users.method.setHuntRole",
  z.tuple([
    z.strictObject({
      targetUserId: z.string(),
      huntId: z.string(),
      role: ConfiguredPermissionLevelEnum,
    }),
  ]),
  z.void(),
);
