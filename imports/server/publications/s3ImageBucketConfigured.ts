import type { Meteor } from "meteor/meteor";
import Settings from "../../lib/models/Settings";
import s3ImageBucketConfigured from "../../lib/publications/s3ImageBucketConfigured";
import { s3BucketUrl } from "../../lib/s3";
import definePublication from "./definePublication";

definePublication(s3ImageBucketConfigured, {
  async run() {
    if (!this.userId) {
      this.ready();
      return;
    }

    const cursor = Settings.find({ name: "s3.image_bucket" });
    let tracked = false;
    const handle: Meteor.LiveQueryHandle = await cursor.observeAsync({
      added: (doc) => {
        tracked = true;
        this.added("s3ImageBucketConfigured", "s3ImageBucketConfigured", {
          configured: doc.value.bucketName !== undefined,
          urlPrefix: doc.value.bucketName
            ? s3BucketUrl(doc.value.bucketRegion, doc.value.bucketName)
            : undefined,
        });
      },
      changed: (newDoc) => {
        this.changed("s3ImageBucketConfigured", "s3ImageBucketConfigured", {
          configured: newDoc.value.bucketName !== undefined,
          urlPrefix: newDoc.value.bucketName
            ? s3BucketUrl(newDoc.value.bucketRegion, newDoc.value.bucketName)
            : undefined,
        });
      },
      removed: () => {
        if (tracked) {
          this.removed("s3ImageBucketConfigured", "s3ImageBucketConfigured");
        }
      },
    });
    this.onStop(() => {
      handle.stop();
    });

    this.ready();
  },
});
