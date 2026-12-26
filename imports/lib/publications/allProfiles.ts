import z from "zod";
import TypedPublication from "./TypedPublication";

export default new TypedPublication(
  "Users.publications.allProfiles",
  z.tuple([]),
);
