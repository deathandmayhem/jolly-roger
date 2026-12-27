import { ListBucketsCommand, S3Client } from "@aws-sdk/client-s3";
import Logger from "../../Logger";
import configureListS3Buckets from "../../methods/configureListS3Buckets";
import { admin } from "../access";
import defineMethod from "./defineMethod";

defineMethod(configureListS3Buckets, {
  access: admin,
  async run() {
    try {
      const s3 = new S3Client();
      const buckets = await s3.send(new ListBucketsCommand({}));
      return (
        buckets.Buckets?.map((b) => b.Name).filter((n) => n !== undefined) ?? []
      );
    } catch (e) {
      // This probably means something is wrong with our AWS credentials
      Logger.warn("Unable to list S3 buckets", { error: e });
      return [];
    }
  },
});
