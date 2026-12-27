import type { Meteor } from "meteor/meteor";
import Settings from "../../lib/models/Settings";
import enabledChatImage from "../../lib/publications/enabledChatImage";
import { anyone } from "../access";
import definePublication from "./definePublication";

definePublication(enabledChatImage, {
  access: anyone,
  async run() {
    const cursor = Settings.find({ name: "s3.image_bucket" });
    let tracked = false;
    const handle: Meteor.LiveQueryHandle = await cursor.observeAsync({
      added: (doc) => {
        tracked = true;
        this.added("enabledChatImage", "enabledChatImage", {
          enabled: doc.value.bucketName !== undefined,
        });
      },
      changed: (newDoc) => {
        this.changed("enabledChatImage", "enabledChatImage", {
          enabled: newDoc.value.bucketName !== undefined,
        });
      },
      removed: () => {
        if (tracked) {
          this.removed("enabledChatImage", "enabledChatImage");
        }
      },
    });
    this.onStop(() => {
      handle.stop();
    });

    this.ready();
  },
});
