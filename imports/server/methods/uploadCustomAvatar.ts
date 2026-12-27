import crypto from "node:crypto";
import { Meteor } from "meteor/meteor";
import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import Logger from "../../Logger";
import MeteorUsers from "../../lib/models/MeteorUsers";
import Settings from "../../lib/models/Settings";
import { userAvatarKey } from "../../lib/s3";
import uploadCustomAvatar from "../../methods/uploadCustomAvatar";
import { loggedIn } from "../access";
import defineMethod from "./defineMethod";

const MAX_AVATAR_SIZE = 2 * 1024 * 1024; // 2MB

defineMethod(uploadCustomAvatar, {
  access: loggedIn,
  async run({ data, mimeType }, { user }) {
    const s3BucketSettings = await Settings.findOneAsync({
      name: "s3.image_bucket",
    });
    if (!s3BucketSettings?.value) {
      throw new Meteor.Error(400, "S3 image bucket is not configured");
    }

    if (data.length > MAX_AVATAR_SIZE) {
      throw new Meteor.Error(
        400,
        `Avatar file size must be less than ${MAX_AVATAR_SIZE / (1024 * 1024)}MB`,
      );
    }

    const hash = crypto
      .createHash("sha256")
      .update(Buffer.from(data))
      .digest("hex");
    const filename = `${hash}.jpeg`;
    const key = userAvatarKey(user._id, filename);

    const s3 = new S3Client({ region: s3BucketSettings.value.bucketRegion });

    await s3.send(
      new PutObjectCommand({
        Bucket: s3BucketSettings.value.bucketName,
        Key: key,
        Body: Buffer.from(data),
        ContentType: mimeType,
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );

    const oldAvatar = user.customAvatar;
    await MeteorUsers.updateAsync(user._id, {
      $set: { customAvatar: filename },
    });

    if (oldAvatar && oldAvatar !== filename) {
      try {
        await s3.send(
          new DeleteObjectCommand({
            Bucket: s3BucketSettings.value.bucketName,
            Key: userAvatarKey(user._id, oldAvatar),
          }),
        );
      } catch (err) {
        Logger.warn("Failed to delete previous avatar from S3", {
          error: err,
          userId: user._id,
          oldAvatar,
        });
      }
    }

    return { customAvatar: filename };
  },
});
