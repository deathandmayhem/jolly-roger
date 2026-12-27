import Jobs from "../../lib/models/Jobs";
import jobsAll from "../../lib/publications/jobsAll";
import { admin } from "../access";
import definePublication from "./definePublication";

definePublication(jobsAll, {
  access: admin,
  run() {
    return Jobs.find({});
  },
});
