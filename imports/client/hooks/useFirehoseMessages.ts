import { EJSON } from "meteor/ejson";
import { Meteor } from "meteor/meteor";
import { useTracker } from "meteor/react-meteor-data";
import { useEffect, useMemo, useState } from "react";
import { FIREHOSE_WINDOW } from "../../lib/config/firehose";
import type { FirehoseSearchTermType } from "../../lib/firehoseSearch";
import {
  firehoseSearchSelector,
  firehoseSearchTerms,
} from "../../lib/firehoseSearch";
import ChatMessages from "../../lib/models/ChatMessages";
import type { PuzzleType } from "../../lib/models/Puzzles";
import chatMessagesForFirehose from "../../lib/publications/chatMessagesForFirehose";
import firehoseCount from "../../lib/publications/firehoseCount";
import firehosePageStart from "../../lib/publications/firehosePageStart";
import roundedTime from "../../lib/roundedTime";
import FirehoseCounts from "../FirehoseCounts";
import FirehosePageStarts from "../FirehosePageStarts";
import typedSubscribe from "../typedSubscribe";
import useObservedFind from "./useObservedFind";
import useTypedSubscribe from "./useTypedSubscribe";

// Newest first. There's always at least one page.
type PageEnds = [Date, ...Date[]];

// Keeps track of where each page ends
function usePageEnds(search: string, isPinned: () => boolean) {
  const [requested, setRequested] = useState<{
    search: string;
    pageEnds: PageEnds;
  }>(() => ({
    search,
    // rounded, so that everyone who opens the page around the same time makes
    // the same subscriptions (Meteor uses one observer for identical queries)
    pageEnds: [roundedTime(FIREHOSE_WINDOW)],
  }));
  let { pageEnds } = requested;
  if (search !== requested.search) {
    // the other pages came from the previous search
    pageEnds = [pageEnds[0]];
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

type Pages = {
  // Every page boundary, newest first, including where the last page starts
  breaks: Date[];
  search: FirehoseSearchTermType[];
};

// We don't search the newest messages on the server, so that everyone's
// subscription to them is the same, whatever they're searching for.
function pageSubscriptions(huntId: string, { breaks, search }: Pages) {
  return breaks.map((since, i) =>
    i === 0
      ? { huntId, since }
      : { huntId, since, before: breaks[i - 1]!, search },
  );
}

// Subscribes to a page of matching messages before each of `pageEnds`, and to
// everything since the first one. Returns the newest set of pages that has
// finished loading.
function useSubscribeToPages(
  huntId: string,
  pageEnds: PageEnds,
  search: FirehoseSearchTermType[] | undefined,
) {
  // Each page starts where the next one ends, so we only need to look up where
  // the last one starts.
  const lastPageEnd = pageEnds.at(-1)!;
  // Zod can reorder the keys of the `search` we get back, and Minimongo
  // compares keys in order, so do our own order-insensitive comparison
  const lastPage = useObservedFind(
    () => FirehosePageStarts.find({ huntId }),
    [huntId],
  ).find(({ before, search: docSearch }) =>
    EJSON.equals(
      { before, search: docSearch },
      { before: lastPageEnd, search },
    ),
  );

  const newPages = search &&
    lastPage && {
      breaks: [...pageEnds, lastPage.start ?? new Date(0)],
      search,
    };
  const [pages, setPages] = useState<Pages>({ breaks: [], search: [] });
  const pagesChanging = !newPages || !EJSON.equals(pages, newPages);
  if (newPages && pagesChanging) {
    setPages(newPages);
  }

  // Stay subscribed to the pages we're showing until their replacements are
  // ready. Otherwise we'd have to show a mix of the two, with gaps in it.
  const [shown, setShown] = useState<Pages>();
  const wanted = pageSubscriptions(huntId, pages);
  const outgoing =
    shown && shown !== pages
      ? pageSubscriptions(huntId, shown).filter(
          (args) => !wanted.some((other) => EJSON.equals(args, other)),
        )
      : [];

  // useTracker behaves differently with/without a dependency list. With one, it
  // starts the new tracker before stopping the old one, and because of that won't
  // reuse the old subscriptions. No dependency list reduces subscription churn.
  const ready = useTracker(() => {
    outgoing.forEach((args) => {
      typedSubscribe(chatMessagesForFirehose, args);
    });
    return wanted
      .map((args) => typedSubscribe(chatMessagesForFirehose, args))
      .every((handle) => handle.ready());
  });
  if (ready && !pagesChanging && shown !== pages) {
    setShown(pages);
  }

  const settled = !pagesChanging && shown === pages;
  const lastPageStart = lastPage?.start;
  // Once everything has loaded, look up where the next page starts too, so that
  // loading it only takes one round trip.
  const lookups =
    settled && lastPageStart ? [lastPageEnd, lastPageStart] : [lastPageEnd];
  useTracker(() => {
    if (search) {
      lookups.forEach((before) => {
        typedSubscribe(firehosePageStart, { huntId, before, search });
      });
    }
  });

  return {
    shown,
    ready: settled,
    lastPageStart,
  };
}

// Most changes to names and puzzles don't affect the search. When they don't,
// keep the old terms, because new ones re-render every message.
function useSearchTerms(
  search: string,
  displayNames: Map<string, string>,
  puzzles: Map<string, PuzzleType>,
  namesLoading: boolean,
) {
  // Without names, we'd search for the wrong thing, and then have to start over
  const newTerms =
    namesLoading && search.trim()
      ? undefined
      : firehoseSearchTerms(search, displayNames, puzzles);
  const [terms, setTerms] = useState(newTerms);
  if (EJSON.equals({ terms }, { terms: newTerms })) {
    return terms;
  }
  setTerms(newTerms);
  return newTerms;
}

// Counts every message in the hunt, whether or not we've loaded it. `newestSince`
// is the time that we're subscribed to all messages since.
function useTotalCount(huntId: string, newestSince: Date) {
  useTypedSubscribe(firehoseCount, { huntId, before: newestSince });
  const older = useObservedFind(
    () => FirehoseCounts.find({ huntId }, { sort: { before: -1 } }),
    [huntId],
  )[0];
  const olderBefore = older?.before;
  const newer = useObservedFind(
    () =>
      olderBefore &&
      ChatMessages.find({ hunt: huntId, timestamp: { $gte: olderBefore } }),
    [huntId, olderBefore],
  );
  return older && newer && older.count + newer.length;
}

// Loads a hunt's newest chat messages that match `search`, plus a page of older
// ones each time you call `loadOlder`.
function useFirehoseMessages(
  huntId: string,
  search: string,
  displayNames: Map<string, string>,
  puzzles: Map<string, PuzzleType>,
  namesLoading: boolean,
  isPinned: () => boolean,
) {
  const { pageEnds, addPage } = usePageEnds(search, isPinned);
  const terms = useSearchTerms(search, displayNames, puzzles, namesLoading);
  const { shown, ready, lastPageStart } = useSubscribeToPages(
    huntId,
    pageEnds,
    terms,
  );
  const totalCount = useTotalCount(huntId, pageEnds[0]);

  const shownTerms = shown?.search;
  const loaded = useObservedFind(
    () =>
      shownTerms &&
      ChatMessages.find(
        { ...firehoseSearchSelector(shownTerms), hunt: huntId },
        { sort: { timestamp: 1 } },
      ),
    [huntId, shownTerms],
  );
  // Leave out messages from pages that are still arriving or going away. This
  // isn't part of the query because a new query would re-render every message.
  const oldest = shown?.breaks.at(-1);
  const messages = useMemo(
    () => (loaded && oldest ? loaded.filter((m) => m.timestamp >= oldest) : []),
    [loaded, oldest],
  );

  return {
    messages,
    totalCount,
    loading: !shown,
    // `breaks` has one more entry than the `pageEnds` it came from
    loadingOlder: !!shown && pageEnds.length >= shown.breaks.length,
    // whether `messages` are still the results of the previous search
    searching: !shownTerms || !EJSON.equals({ terms }, { terms: shownTerms }),
    // changes when `messages` switches to the results of a different search
    shownSearch: shownTerms?.map(({ text }) => text).join(" "),
    // the last break is 0 if there's nothing older
    hasOlder: !!oldest && oldest.getTime() > 0,
    loadOlder:
      ready && lastPageStart ? () => addPage(lastPageStart) : undefined,
  };
}

export default useFirehoseMessages;
