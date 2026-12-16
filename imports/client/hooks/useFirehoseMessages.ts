import { EJSON } from "meteor/ejson";
import { Meteor } from "meteor/meteor";
import { useTracker } from "meteor/react-meteor-data";
import { useEffect, useState } from "react";
import { FIREHOSE_WINDOW } from "../../lib/config/firehose";
import ChatMessages from "../../lib/models/ChatMessages";
import chatMessagesForFirehose from "../../lib/publications/chatMessagesForFirehose";
import firehosePageStart from "../../lib/publications/firehosePageStart";
import roundedTime from "../../lib/roundedTime";
import FirehosePageStarts from "../FirehosePageStarts";
import typedSubscribe from "../typedSubscribe";
import useObservedFind from "./useObservedFind";
import useTypedSubscribe from "./useTypedSubscribe";

// Keeps track of where each page ends, newest first
function usePageEnds(isPinned: () => boolean) {
  const [pageEnds, setPageEnds] = useState(() => [
    // rounded, so that everyone who opens the page around the same time makes
    // the same subscriptions (Meteor uses one observer for identical queries)
    roundedTime(FIREHOSE_WINDOW),
  ]);

  // Every so often, drop the older pages and start over from a more recent time,
  // so that we don't keep accumulating messages for as long as the tab is open.
  // If you've scrolled up, you might be reading them, so leave them alone.
  useEffect(() => {
    const interval = Meteor.setInterval(() => {
      if (isPinned()) {
        setPageEnds([roundedTime(FIREHOSE_WINDOW)]);
      }
    }, FIREHOSE_WINDOW);
    return () => Meteor.clearInterval(interval);
  }, [isPinned]);

  const addPage = (pageEnd: Date) => {
    setPageEnds([...pageEnds, pageEnd]);
  };

  return { pageEnds, addPage };
}

// Subscribes to a page of messages before each of `pageEnds`, and to
// everything since the first one.
function useSubscribeToPages(huntId: string, pageEnds: Date[]) {
  // Each page starts where the next one ends, so we only need to look up where
  // the last one starts.
  const lastPageEnd = pageEnds.at(-1)!;
  useTypedSubscribe(firehosePageStart, { huntId, before: lastPageEnd });
  const [lastPage] = useObservedFind(
    () => FirehosePageStarts.find({ before: lastPageEnd }),
    [lastPageEnd],
  );

  // Every page boundary, including where the last page starts. While we wait to
  // find that out, we keep using the previous ones, so that messages don't
  // disappear and then come back.
  const newPages = lastPage && {
    breaks: [...pageEnds, lastPage.start ?? new Date(0)],
  };
  const [pages, setPages] = useState({ breaks: [] as Date[] });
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

// Loads a hunt's newest chat messages, plus a page of older ones each time you
// call `loadOlder`.
function useFirehoseMessages(huntId: string, isPinned: () => boolean) {
  const { pageEnds, addPage } = usePageEnds(isPinned);
  const { ready, lastPageStart, hasOlder } = useSubscribeToPages(
    huntId,
    pageEnds,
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
        : ChatMessages.find({ hunt: huntId }, { sort: { timestamp: 1 } }),
    [loading, huntId],
  );

  return {
    messages: messages ?? [],
    loading,
    hasOlder,
    loadOlder:
      ready && lastPageStart ? () => addPage(lastPageStart) : undefined,
  };
}

export default useFirehoseMessages;
