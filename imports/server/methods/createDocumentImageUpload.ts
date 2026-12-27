import { Random } from "meteor/random";
import createDocumentImageUpload from "../../methods/createDocumentImageUpload";
import { documentMember } from "../access";
import getS3UploadParams from "../getS3UploadParams";
import defineMethod from "./defineMethod";

defineMethod(createDocumentImageUpload, {
  access: documentMember,
  run({ filename, mimeType }, { document }) {
    const key = `${document.hunt}/${document._id}/${Random.id()}-${filename}`;

    return getS3UploadParams(key, mimeType);
  },
});
