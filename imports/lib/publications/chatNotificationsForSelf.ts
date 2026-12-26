import z from "zod";
import TypedPublication from "./TypedPublication";

export default new TypedPublication(
  "ChatNotifications.publications.forSelf",
  z.tuple([]),
);
