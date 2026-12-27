import { Meteor } from "meteor/meteor";
import { Random } from "meteor/random";
import createChatImageUpload from "../../methods/createChatImageUpload";
import { puzzleMember } from "../access";
import getS3UploadParams from "../getS3UploadParams";
import defineMethod from "./defineMethod";

defineMethod(createChatImageUpload, {
  access: puzzleMember,
  run({ mimeType }, { puzzle }) {
    if (!mimeType.startsWith("image/")) {
      throw new Meteor.Error(403, "Only image files can be uploaded in chat.");
    }

    const key = `${puzzle.hunt}/${puzzle._id}/${Random.id()}`;

    return getS3UploadParams(key, mimeType);
  },
});
