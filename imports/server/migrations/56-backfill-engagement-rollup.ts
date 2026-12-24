import { rebuildEngagementRollup } from "../engagementRollup";
import Migrations from "./Migrations";

Migrations.add({
  version: 56,
  name: "Backfill engagement rollup",
  async up() {
    await rebuildEngagementRollup();
  },
});
