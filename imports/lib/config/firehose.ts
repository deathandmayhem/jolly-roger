import type { FirehoseSearchTermType } from "../firehoseSearch";

export const FIREHOSE_PAGE_SIZE = 200;

export const FIREHOSE_WINDOW = 10 * 60 * 1000; // milliseconds

export const FIREHOSE_PAGE_STARTS_COLLECTION = "firehosePageStarts";

export type PublishedFirehosePageStart = {
  _id: string;
  huntId: string;
  before: Date;
  search: FirehoseSearchTermType[];
  // unset if there's nothing older
  start?: Date;
};

export const FIREHOSE_COUNTS_COLLECTION = "firehoseCounts";

export type PublishedFirehoseCount = {
  _id: string;
  huntId: string;
  // `count` covers messages sent before this
  before: Date;
  count: number;
};
