import z from "zod";
import TypedPublication from "./TypedPublication";

export default new TypedPublication(
  "Setup.publications.googleScriptInfo",
  z.tuple([]),
);
