import { Mongo } from "meteor/mongo";
import type { PublishedFirehosePageStart } from "../lib/config/firehose";
import { FIREHOSE_PAGE_STARTS_COLLECTION } from "../lib/config/firehose";

// Pseudo-collection published by firehosePageStart
export default new Mongo.Collection<PublishedFirehosePageStart>(
  FIREHOSE_PAGE_STARTS_COLLECTION,
);
