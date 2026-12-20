import { EJSON } from "meteor/ejson";
import { Meteor } from "meteor/meteor";
import { useTracker } from "meteor/react-meteor-data";
import { useEffect, useState } from "react";
import { FIREHOSE_WINDOW } from "../../lib/config/firehose";
import type { FirehoseSearchTermType } from "../../lib/firehoseSearch";
import {
  firehoseSearchSelector,
  firehoseSearchTerms,
} from "../../lib/firehoseSearch";
import ChatMessages from "../../lib/models/ChatMessages";
import type { PuzzleType } from "../../lib/models/Puzzles";
import chatMessagesForFirehose from "../../lib/publications/chatMessagesForFirehose";
import firehosePageStart from "../../lib/publications/firehosePageStart";
import roundedTime from "../../lib/roundedTime";
import FirehosePageStarts from "../FirehosePageStarts";
import typedSubscribe from "../typedSubscribe";
import useObservedFind from "./useObservedFind";
import useTypedSubscribe from "./useTypedSubscribe";

// Keeps track of where each page ends, newest first
function usePageEnds(search: string, isPinned: () => boolean) {
  const [requested, setRequested] = useState(() => ({
    search,
    // rounded, so that everyone who opens the page around the same time makes
    // the same subscriptions (Meteor uses one observer for identical queries)
    pageEnds: [roundedTime(FIREHOSE_WINDOW)],
  }));
  let { pageEnds } = requested;
  if (search !== requested.search) {
    // the other pages came from the previous search
    pageEnds = pageEnds.slice(0, 1);
    setRequested({ search, pageEnds });
  }

  // Every so often, drop the older pages and start over from a more recent time,
  // so that we don't keep accumulating messages for as long as the tab is open.
  // If you've scrolled up, you might be reading them, so leave them alone.
  useEffect(() => {
    const interval = Meteor.setInterval(() => {
      if (isPinned()) {
        setRequested((prev) => ({
          ...prev,
          pageEnds: [roundedTime(FIREHOSE_WINDOW)],
        }));
      }
    }, FIREHOSE_WINDOW);
    return () => Meteor.clearInterval(interval);
  }, [isPinned]);

  const addPage = (pageEnd: Date) => {
    setRequested({ search, pageEnds: [...pageEnds, pageEnd] });
  };

  return { pageEnds, addPage };
}

// Subscribes to a page of matching messages before each of `pageEnds`, and to
// everything since the first one. We don't search the newest messages on the
// server, so that everyone's subscription to them is the same, whatever
// they're searching for.
function useSubscribeToPages(
  huntId: string,
  pageEnds: Date[],
  search: FirehoseSearchTermType[],
) {
  // Each page starts where the next one ends, so we only need to look up where
  // the last one starts.
  const lastPageEnd = pageEnds.at(-1)!;
  useTypedSubscribe(firehosePageStart, { huntId, before: lastPageEnd, search });
  // Zod can reorder the keys of the `search` we get back, and Minimongo
  // compares keys in order, so do our own order-insensitive comparison
  const lastPage = useObservedFind(
    () => FirehosePageStarts.find({ before: lastPageEnd }),
    [lastPageEnd],
  ).find((doc) => EJSON.equals({ search: doc.search }, { search }));

  // Every page boundary, including where the last page starts, and the search
  // that they were picked for. While we wait to find out where the last page
  // starts, we keep using the previous ones, so that messages don't disappear and
  // then come back.
  const newPages = lastPage && {
    breaks: [...pageEnds, lastPage.start ?? new Date(0)],
    search,
  };
  const [pages, setPages] = useState({ breaks: [] as Date[], search });
  const pagesChanging = !newPages || !EJSON.equals(pages, newPages);
  if (newPages && pagesChanging) {
    setPages(newPages);
  }

  // useTracker behaves differently with/without a dependency list. With one, it
  // starts the new tracker before stopping the old one, and because of that won't
  // reuse the old subscriptions. No dependency list reduces subscription churn.
  const ready = useTracker(() =>
    pages.breaks
      .map((since, i) =>
        i === 0
          ? typedSubscribe(chatMessagesForFirehose, { huntId, since })
          : typedSubscribe(chatMessagesForFirehose, {
              huntId,
              since,
              before: pages.breaks[i - 1]!,
              search: pages.search,
            }),
      )
      .every((handle) => handle.ready()),
  );

  return {
    ready: ready && !pagesChanging,
    lastPageStart: lastPage?.start,
    // the last break is 0 if there's nothing older
    hasOlder: pages.breaks.length > 0 && pages.breaks.at(-1)!.getTime() > 0,
  };
}

// Most changes to names and puzzles don't affect the search. When they don't,
// keep the old terms, because new ones re-render every message.
function useSearchTerms(
  search: string,
  displayNames: Map<string, string>,
  puzzles: Map<string, PuzzleType>,
) {
  const newTerms = firehoseSearchTerms(search, displayNames, puzzles);
  const [terms, setTerms] = useState(newTerms);
  if (EJSON.equals({ terms }, { terms: newTerms })) {
    return terms;
  }
  setTerms(newTerms);
  return newTerms;
}

// Loads a hunt's newest chat messages that match `search`, plus a page of older
// ones each time you call `loadOlder`.
function useFirehoseMessages(
  huntId: string,
  search: string,
  displayNames: Map<string, string>,
  puzzles: Map<string, PuzzleType>,
  isPinned: () => boolean,
) {
  const { pageEnds, addPage } = usePageEnds(search, isPinned);
  const terms = useSearchTerms(search, displayNames, puzzles);
  const { ready, lastPageStart, hasOlder } = useSubscribeToPages(
    huntId,
    pageEnds,
    terms,
  );

  // Unlike `ready`, this stays false while we load other pages
  const [loading, setLoading] = useState(true);
  if (loading && ready) {
    setLoading(false);
  }

  const messages = useObservedFind(
    () =>
      loading
        ? undefined
        : ChatMessages.find(
            { ...firehoseSearchSelector(terms), hunt: huntId },
            { sort: { timestamp: 1 } },
          ),
    [loading, huntId, terms],
  );

  return {
    messages: messages ?? [],
    loading,
    searching: !ready,
    hasOlder,
    loadOlder:
      ready && lastPageStart ? () => addPage(lastPageStart) : undefined,
  };
}

export default useFirehoseMessages;
