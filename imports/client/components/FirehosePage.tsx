import { useTracker } from "meteor/react-meteor-data";
import { faEraser } from "@fortawesome/free-solid-svg-icons/faEraser";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { TFunction } from "i18next";
import type { UIEvent } from "react";
import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import Button from "react-bootstrap/Button";
import type { FormControlProps } from "react-bootstrap/FormControl";
import FormControl from "react-bootstrap/FormControl";
import FormGroup from "react-bootstrap/FormGroup";
import InputGroup from "react-bootstrap/InputGroup";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import styled from "styled-components";
import { useDebounceValue } from "usehooks-ts";
import { normalizeFirehoseSearch } from "../../lib/firehoseSearch";
import { indexedById } from "../../lib/listUtils";
import type { ChatMessageType } from "../../lib/models/ChatMessages";
import type { PuzzleType } from "../../lib/models/Puzzles";
import Puzzles from "../../lib/models/Puzzles";
import puzzlesForHunt from "../../lib/publications/puzzlesForHunt";
import flattenChatContent from "../flattenChatContent";
import { useBreadcrumb } from "../hooks/breadcrumb";
import useFirehoseMessages from "../hooks/useFirehoseMessages";
import useFocusRefOnFindHotkey from "../hooks/useFocusRefOnFindHotkey";
import useHoldPlace from "../hooks/useHoldPlace";
import useObservedFind from "../hooks/useObservedFind";
import useSearchString from "../hooks/useSearchString";
import useStickToBottom from "../hooks/useStickToBottom";
import useSubscribeDisplayNames from "../hooks/useSubscribeDisplayNames";
import useTypedSubscribe from "../hooks/useTypedSubscribe";
import indexedDisplayNames from "../indexedDisplayNames";
import CalendarTime from "./CalendarTime";
import FixedLayout from "./styling/FixedLayout";

const SEARCH_DEBOUNCE = 300; // milliseconds

const FirehosePageLayout = styled.div`
  padding: 8px 15px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: flex-start;
  height: 100%;

  > * {
    width: 100%;
  }
`;

interface MessageProps {
  msg: ChatMessageType;
  displayNames: Map<string, string>;
  puzzle: PuzzleType | undefined;
}

const PreWrapSpan = styled.span`
  display: block;
  white-space: pre-wrap;
  padding-left: 1em;
`;

function asFlatString(
  chatMessage: ChatMessageType,
  displayNames: Map<string, string>,
  t: TFunction,
): string {
  if (!chatMessage.content) {
    return t("chat.deleted", "(message deleted)");
  }
  const text = flattenChatContent(chatMessage.content, displayNames, t);
  return chatMessage.edited ? `${text} ${t("chat.edited", "(edited)")}` : text;
}

const Message = React.memo(({ msg, displayNames, puzzle }: MessageProps) => {
  const { t } = useTranslation();
  const displayName = msg.sender
    ? (displayNames.get(msg.sender) ?? "???")
    : "jolly-roger";
  const messageText = asFlatString(msg, displayNames, t);
  const hasNewline = messageText.includes("\n");
  return (
    <div>
      <span>
        [<CalendarTime date={msg.timestamp} short />] [
        {puzzle !== undefined ? (
          <>
            <span>{puzzle.deleted ? "deleted: " : ""}</span>
            <a
              href={`/hunts/${msg.hunt}/puzzles/${msg.puzzle}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {puzzle.title}
            </a>
          </>
        ) : (
          <span>deleted: no data</span>
        )}
        {"] "}
        {displayName}
        {": "}
      </span>
      {hasNewline ? (
        <PreWrapSpan>{messageText}</PreWrapSpan>
      ) : (
        <span>{messageText}</span>
      )}
    </div>
  );
});

// Always one line tall, so that the messages don't move when it changes
const StatusLine = styled.div`
  flex-shrink: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const MessagesPane = styled.div`
  overflow-y: scroll;
  flex: 1;
`;

// Older messages are added below this row, so if the browser uses it to keep
// your place, they push down whatever you're reading.
const LoadingOlderRow = styled.div`
  overflow-anchor: none;
`;

const HuntFirehose = ({ huntId }: { huntId: string }) => {
  const [searchString, setSearchString] = useSearchString();
  const search = normalizeFirehoseSearch(searchString);
  const [debouncedSearch] = useDebounceValue(search, SEARCH_DEBOUNCE);

  const { t } = useTranslation();

  useBreadcrumb({
    title: t("chat.firehose.breadcrumbTitle", "Firehose"),
    path: `/hunts/${huntId}/firehose`,
  });

  const profilesLoading = useSubscribeDisplayNames(huntId);
  const puzzlesLoading = useTypedSubscribe(puzzlesForHunt, {
    huntId,
    includeDeleted: true,
  });
  const namesLoading = profilesLoading() || puzzlesLoading();

  const displayNames = useTracker(() => {
    return namesLoading ? new Map<string, string>() : indexedDisplayNames();
  }, [namesLoading]);
  const allPuzzles = useObservedFind(
    () =>
      namesLoading ? undefined : Puzzles.findAllowingDeleted({ hunt: huntId }),
    [namesLoading, huntId],
  );
  const puzzles = useMemo(() => {
    if (!allPuzzles) {
      return new Map<string, PuzzleType>();
    }
    return indexedById(allPuzzles);
  }, [allPuzzles]);

  const { scrollRef, contentRef, scrollToBottom, isPinned } =
    useStickToBottom();
  useHoldPlace(scrollRef, contentRef);
  const {
    loading: chatMessagesLoading,
    hasOlder,
    loadingOlder,
    searching,
    shownSearch,
    messages,
    totalCount,
    loadOlder,
  } = useFirehoseMessages(
    huntId,
    debouncedSearch,
    displayNames,
    puzzles,
    namesLoading,
    isPinned,
  );
  const loading = namesLoading || chatMessagesLoading;

  useLayoutEffect(() => {
    scrollToBottom();
  }, [shownSearch, scrollToBottom]);

  const searchBarRef = useRef<HTMLInputElement>(null);

  useFocusRefOnFindHotkey(searchBarRef);

  const onSearchStringChange: NonNullable<FormControlProps["onChange"]> =
    useCallback(
      (e) => {
        setSearchString(e.currentTarget.value);
      },
      [setSearchString],
    );

  const clearSearch = useCallback(() => {
    setSearchString("");
  }, [setSearchString]);

  const shownCount = messages.length;
  const isSearch = search !== "";
  const searchPending = searching || search !== debouncedSearch;
  let status;
  if (isSearch && searchPending) {
    status = t("chat.firehose.searching", "Searching...");
  } else if (loading || searchPending || totalCount === undefined) {
    status = t("chat.firehose.loading", "Loading messages...");
  } else if (loadingOlder) {
    status = t("chat.firehose.loadingOlder", "Loading older messages...");
  } else if (!isSearch) {
    status = t(
      "chat.firehose.messageCount",
      "Showing {{shownCount, number}} of {{totalCount, number}} messages",
      { shownCount, totalCount },
    );
  } else if (hasOlder) {
    status = t(
      "chat.firehose.matchesOrMore",
      "{{count, number}}+ matches in {{totalCount, number}} messages. Older ones load as you scroll up.",
      { count: shownCount, totalCount },
    );
  } else {
    status = t(
      "chat.firehose.matches",
      "{{count, number}} matches in {{totalCount, number}} messages",
      { count: shownCount, totalCount },
    );
  }

  const onScroll = (e: UIEvent<HTMLElement>) => {
    // Start loading before you reach the top
    const { scrollTop, clientHeight } = e.currentTarget;
    if (scrollTop < 2 * clientHeight) {
      loadOlder?.();
    }
  };

  // You can reach the top while we can't load more yet, e.g. while a new search
  // loads. There's nowhere left to scroll, so onScroll won't be called again.
  // No dependency list, because `loadOlder` is new on every render anyway.
  useEffect(() => {
    const scroller = scrollRef.current;
    if (scroller && scroller.scrollTop <= 0 && !isPinned()) {
      loadOlder?.();
    }
  });

  const searchId = useId();

  return (
    <FixedLayout>
      <FirehosePageLayout>
        <h1>{t("chat.firehose.title", "Firehose")}</h1>
        <p>
          {t(
            "chat.firehose.description",
            "This log includes all chat messages hunt-wide. Older messages load as you scroll up.",
          )}
        </p>
        <FormGroup className="mb-3" controlId={searchId}>
          <InputGroup>
            <FormControl
              as="input"
              type="text"
              ref={searchBarRef}
              placeholder={t(
                "chat.firehose.filterBy",
                "Filter by message contents",
              )}
              value={searchString}
              onChange={onSearchStringChange}
            />
            <Button variant="secondary" onClick={clearSearch}>
              <FontAwesomeIcon icon={faEraser} />
            </Button>
          </InputGroup>
        </FormGroup>
        <StatusLine>{status}</StatusLine>
        <MessagesPane ref={scrollRef} onScroll={onScroll}>
          {!loading && hasOlder && (
            <LoadingOlderRow>
              {t("chat.firehose.loadingOlder", "Loading older messages...")}
            </LoadingOlderRow>
          )}
          <div ref={contentRef}>
            {!loading &&
              messages.map((msg) => (
                <Message
                  key={msg._id}
                  msg={msg}
                  puzzle={puzzles.get(msg.puzzle)}
                  displayNames={displayNames}
                />
              ))}
          </div>
        </MessagesPane>
      </FirehosePageLayout>
    </FixedLayout>
  );
};

const FirehosePage = () => {
  const huntId = useParams<"huntId">().huntId!;
  // The pages we've loaded only make sense for one hunt
  return <HuntFirehose key={huntId} huntId={huntId} />;
};

export default FirehosePage;
