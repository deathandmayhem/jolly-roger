import BlobMappings from "../../lib/models/BlobMappings";
import blobMappingsAll from "../../lib/publications/blobMappingsAll";
import { anyone } from "../access";
import definePublication from "./definePublication";

definePublication(blobMappingsAll, {
  access: anyone,
  run() {
    return BlobMappings.find({});
  },
});
