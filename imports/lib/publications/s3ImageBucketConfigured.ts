import z from "zod";
import TypedPublication from "./TypedPublication";

// Published to every logged-in client without an explicit subscription
export default new TypedPublication(null, z.tuple([]));
