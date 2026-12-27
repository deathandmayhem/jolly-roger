import { Random } from "meteor/random";
import {
  FIREHOSE_PAGE_SIZE,
  FIREHOSE_PAGE_STARTS_COLLECTION,
} from "../../lib/config/firehose";
import { firehoseSearchSelector } from "../../lib/firehoseSearch";
import ChatMessages from "../../lib/models/ChatMessages";
import firehosePageStart from "../../lib/publications/firehosePageStart";
import { huntMember } from "../access";
import definePublication from "./definePublication";

definePublication(firehosePageStart, {
  access: huntMember,
  async run({ huntId, before, search }) {
    const oldestOnPage = await ChatMessages.findOneAsync(
      {
        ...firehoseSearchSelector(search),
        hunt: huntId,
        timestamp: { $lt: before },
      },
      {
        sort: { timestamp: -1 },
        skip: FIREHOSE_PAGE_SIZE - 1,
        projection: { timestamp: 1 },
      },
    );
    this.added(FIREHOSE_PAGE_STARTS_COLLECTION, Random.id(), {
      huntId,
      before,
      search,
      start: oldestOnPage?.timestamp,
    });
    this.ready();
    return undefined;
  },
});
