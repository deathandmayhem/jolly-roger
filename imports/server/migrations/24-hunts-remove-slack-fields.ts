import type { Mongo } from "meteor/mongo";
import type { HuntType } from "../../lib/models/Hunts";
import Hunts from "../../lib/models/Hunts";
import Migrations from "./Migrations";

Migrations.add({
  version: 24,
  name: "Remove Slack-related fields from Hunts",
  async up() {
    // These fields are no longer in the schema, so opt out of having the
    // selector checked
    const selector: Mongo.Selector<HuntType> = {
      $or: [
        { firehoseSlackChannel: { $exists: true } },
        { puzzleHooksSlackChannel: { $exists: true } },
      ],
    };
    for await (const h of Hunts.find(selector) as any) {
      await Hunts.collection.rawCollection().updateOne(
        { _id: h._id },
        {
          $unset: {
            firehoseSlackChannel: 1,
            puzzleHooksSlackChannel: 1,
          },
        },
        {
          bypassDocumentValidation: true,
        },
      );
    }
  },
});
