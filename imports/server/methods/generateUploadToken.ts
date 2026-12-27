import generateUploadToken from "../../methods/generateUploadToken";
import { admin } from "../access";
import UploadTokens from "../models/UploadTokens";
import defineMethod from "./defineMethod";

defineMethod(generateUploadToken, {
  access: admin,
  async run({ assetName, assetMimeType }) {
    const token = await UploadTokens.insertAsync({
      asset: assetName,
      mimeType: assetMimeType,
    });
    return token;
  },
});
