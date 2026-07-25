import z from "zod";
import TypedMethod from "./TypedMethod";

export default new TypedMethod(
  "Users.methods.removeCustomAvatar",
  z.tuple([]),
  z.void(),
);
