import { useTracker } from "meteor/react-meteor-data";
import { faEraser } from "@fortawesome/free-solid-svg-icons/faEraser";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { TFunction } from "i18next";
import type { UIEvent } from "react";
import React, {
  useCallback,
  useDeferredValue,
  useId,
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

const MessagesPane = styled.div`
  overflow-y: scroll;
  flex: 1;
`;

// Older messages are added below this row, so if the browser uses it to keep
// your place, they push down whatever you're reading.
const LoadingOlderRow = styled.div`
  overflow-anchor: none;
`;

// Could probably move to imports/client/search some day.
// Still in this file for now since we use asFlatString.
function compileChatMessageMatcher(
  puzzles: Map<string, PuzzleType>,
  displayNames: Map<string, string>,
  searchKeys: string[],
  t: TFunction,
): (c: ChatMessageType) => boolean {
  // Given a set of puzzles, display names, and search keys,
  // compileChatMessageMatcher returns a function that, given a chat message,
  // returns true if all search keys match that message in some way, and
  // false if any of the search keys cannot be found.
  const lowerSearchKeys = searchKeys.map((key) => key.toLowerCase());
  return (chatMessage) => {
    const haystackString = asFlatString(
      chatMessage,
      displayNames,
      t,
    ).toLowerCase();
    const senderDisplayName = (
      chatMessage.sender
        ? (displayNames.get(chatMessage.sender) ?? "")
        : "jolly-roger"
    ).toLowerCase();
    const puzzleName =
      puzzles.get(chatMessage.puzzle)?.title.toLowerCase() ?? "";
    return lowerSearchKeys.every((key) => {
      return (
        haystackString.includes(key) ||
        senderDisplayName.includes(key) ||
        puzzleName.includes(key)
      );
    });
  };
}

const FirehosePage = () => {
  const huntId = useParams<"huntId">().huntId!;
  const [searchString, setSearchString] = useSearchString();
  const deferredSearchString = useDeferredValue(searchString);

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
  const { scrollRef, contentRef, isPinned } = useStickToBottom();
  useHoldPlace(scrollRef, contentRef);
  const {
    loading: chatMessagesLoading,
    hasOlder,
    messages: chatMessages,
    loadOlder,
  } = useFirehoseMessages(huntId, isPinned);
  const loading = profilesLoading() || puzzlesLoading() || chatMessagesLoading;

  const displayNames = useTracker(() => {
    return loading ? new Map<string, string>() : indexedDisplayNames();
  }, [loading]);
  const allPuzzles = useObservedFind(
    () => (loading ? undefined : Puzzles.findAllowingDeleted({ hunt: huntId })),
    [loading, huntId],
  );
  const puzzles = useMemo(() => {
    if (!allPuzzles) {
      return new Map<string, PuzzleType>();
    }
    return indexedById(allPuzzles);
  }, [allPuzzles]);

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

  const filteredChats = useCallback(
    (allChatMessages: ChatMessageType[]) => {
      const searchKeys = deferredSearchString.split(" ");
      let interestingChatMessages;

      if (searchKeys.length === 1 && searchKeys[0] === "") {
        interestingChatMessages = allChatMessages;
      } else {
        const searchKeysWithEmptyKeysRemoved = searchKeys.filter((key) => {
          return key.length > 0;
        });
        const isInteresting = compileChatMessageMatcher(
          puzzles,
          displayNames,
          searchKeysWithEmptyKeysRemoved,
          t,
        );
        interestingChatMessages = allChatMessages.filter(isInteresting);
      }

      return interestingChatMessages;
    },
    [deferredSearchString, puzzles, displayNames, t],
  );

  const chats = useMemo(() => {
    return filteredChats(chatMessages);
  }, [filteredChats, chatMessages]);

  const onScroll = (e: UIEvent<HTMLElement>) => {
    // Start loading before you reach the top
    if (e.currentTarget.scrollTop < 500) {
      loadOlder?.();
    }
  };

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
        <div>
          {t(
            "chat.firehose.messageCount",
            "Showing {{filteredCount}}/{{totalCount}} messages",
            {
              filteredCount: chats.length,
              totalCount: chatMessages.length,
            },
          )}
        </div>
        <MessagesPane ref={scrollRef} onScroll={onScroll}>
          {!loading && hasOlder && (
            <LoadingOlderRow>
              {t("chat.firehose.loadingOlder", "Loading older messages...")}
            </LoadingOlderRow>
          )}
          <div ref={contentRef}>
            {loading
              ? t("chat.firehose.loading", "Loading chat messages...")
              : chats.map((msg) => (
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

export default FirehosePage;
