import type { Meteor } from "meteor/meteor";
import MeteorUsers from "../../lib/models/MeteorUsers";
import hasUsers from "../../lib/publications/hasUsers";
import { anyone } from "../access";
import definePublication from "./definePublication";

definePublication(hasUsers, {
  access: anyone,
  async run() {
    // Publish a pseudo-collection which just communicates if there are any users
    // at all, so we can either guide users through the server setup flow or just
    // point them at the login page.
    const cursor = MeteorUsers.find();
    if ((await cursor.countAsync()) > 0) {
      this.added("hasUsers", "hasUsers", { hasUsers: true });
    } else {
      let handle: Meteor.LiveQueryHandle | undefined =
        await cursor.observeChangesAsync({
          added: (_id) => {
            this.added("hasUsers", "hasUsers", { hasUsers: true });
            if (handle) {
              handle.stop();
            }
            handle = undefined;
          },
        });
      this.onStop(() => {
        if (handle) {
          handle.stop();
        }
      });
    }

    this.ready();
  },
});
