export const FIREHOSE_PAGE_SIZE = 200;

export const FIREHOSE_WINDOW = 10 * 60 * 1000; // milliseconds

export const FIREHOSE_PAGE_STARTS_COLLECTION = "firehosePageStarts";

export type PublishedFirehosePageStart = {
  _id: string;
  before: Date;
  // unset if there's nothing older
  start?: Date;
};
