import { Mongo } from "meteor/mongo";
import type { PublishedFirehoseCount } from "../lib/config/firehose";
import { FIREHOSE_COUNTS_COLLECTION } from "../lib/config/firehose";

// Pseudo-collection published by firehoseCount
export default new Mongo.Collection<PublishedFirehoseCount>(
  FIREHOSE_COUNTS_COLLECTION,
);
