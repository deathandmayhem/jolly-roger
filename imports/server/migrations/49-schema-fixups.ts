import type { Mongo } from "meteor/mongo";
import MeteorUsers from "../../lib/models/MeteorUsers";
import type { PuzzleType } from "../../lib/models/Puzzles";
import Puzzles from "../../lib/models/Puzzles";
import Migrations from "./Migrations";

Migrations.add({
  version: 49,
  name: "Fix up database errors discovered by schema validation",
  async up() {
    // In 20-puzzle-multiple-answers.ts, we added the answers field but never
    // unset the old "answer" field. (It's no longer in the schema, so opt out
    // of having the selector checked)
    const selector: Mongo.Selector<PuzzleType> = { answer: { $exists: true } };
    for await (const puzzle of Puzzles.find(selector)) {
      await Puzzles.updateAsync(puzzle._id, { $unset: { answer: 1 } });
    }

    // Prior to this revision, we would receive and store a "null" value for
    // Discord avatar, when our schema wants that value to be absent
    const users = MeteorUsers.find({
      "discordAccount.avatar": { $eq: null, $exists: true },
    });
    for await (const user of users) {
      await MeteorUsers.updateAsync(user._id, {
        $unset: { "discordAccount.avatar": 1 },
      });
    }
  },
});
