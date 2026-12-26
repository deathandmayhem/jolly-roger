import ChatMessages from "../../lib/models/ChatMessages";
import Puzzles from "../../lib/models/Puzzles";
import Migrations from "./Migrations";

Migrations.add({
  version: 57,
  name: "Unset optional flags that are false",
  async up() {
    // The schemas no longer allow false, so the types don't let us query for it
    await Puzzles.updateAsync(
      { completedWithNoAnswer: false } as any,
      { $unset: { completedWithNoAnswer: 1 } },
      { multi: true },
    );
    await ChatMessages.updateAsync(
      { edited: false } as any,
      { $unset: { edited: 1 } },
      { multi: true },
    );
  },
});
