import { DeleteObjectCommand, S3Client } from "@aws-sdk/client-s3";
import Logger from "../../Logger";
import MeteorUsers from "../../lib/models/MeteorUsers";
import Settings from "../../lib/models/Settings";
import { userAvatarKey } from "../../lib/s3";
import removeCustomAvatar from "../../methods/removeCustomAvatar";
import { loggedIn } from "../access";
import defineMethod from "./defineMethod";

defineMethod(removeCustomAvatar, {
  access: loggedIn,
  async run({ user }) {
    const oldAvatar = user.customAvatar;
    if (!oldAvatar) {
      return;
    }

    await MeteorUsers.updateAsync(user._id, {
      $unset: { customAvatar: 1 },
    });

    const s3BucketSettings = await Settings.findOneAsync({
      name: "s3.image_bucket",
    });
    if (s3BucketSettings?.value) {
      try {
        const s3 = new S3Client({
          region: s3BucketSettings.value.bucketRegion,
        });
        await s3.send(
          new DeleteObjectCommand({
            Bucket: s3BucketSettings.value.bucketName,
            Key: userAvatarKey(user._id, oldAvatar),
          }),
        );
      } catch (err) {
        Logger.warn("Failed to delete avatar from S3", {
          error: err,
          userId: user._id,
          oldAvatar,
        });
      }
    }
  },
});
