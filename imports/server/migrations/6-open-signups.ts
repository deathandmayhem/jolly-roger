import type { Mongo } from "meteor/mongo";
import type { HuntType } from "../../lib/models/Hunts";
import Hunts from "../../lib/models/Hunts";
import Migrations from "./Migrations";

Migrations.add({
  version: 6,
  name: "Backfill new open signups property on hunts",
  async up() {
    // openSignups is no longer in the schema, so opt out of having the selector
    // checked
    const selector: Mongo.Selector<HuntType> = { openSignups: null };
    await Hunts.updateAsync(
      selector,
      { $set: { openSignups: false } },
      { multi: true },
    );
  },
});
