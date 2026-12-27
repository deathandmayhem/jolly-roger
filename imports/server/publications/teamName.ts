import type { Meteor } from "meteor/meteor";
import Settings from "../../lib/models/Settings";
import teamName from "../../lib/publications/teamName";
import { anyone } from "../access";
import definePublication from "./definePublication";

definePublication(teamName, {
  access: anyone,
  async run() {
    const cursor = Settings.find({ name: "teamname" });
    let tracked = false;
    const handle: Meteor.LiveQueryHandle = await cursor.observeAsync({
      added: (doc) => {
        tracked = true;
        this.added("teamName", "teamName", { name: doc.value.teamName });
      },
      changed: (newDoc) => {
        this.changed("teamName", "teamName", { name: newDoc.value.teamName });
      },
      removed: () => {
        if (tracked) {
          this.removed("teamName", "teamName");
        }
      },
    });
    this.onStop(() => {
      handle.stop();
    });

    this.ready();
  },
});
