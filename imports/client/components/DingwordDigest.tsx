import { faCaretDown } from "@fortawesome/free-solid-svg-icons/faCaretDown";
import { faCaretRight } from "@fortawesome/free-solid-svg-icons/faCaretRight";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import styled from "styled-components";
import type { ChatNotificationType } from "../../lib/models/ChatNotifications";
import type { HuntType } from "../../lib/models/Hunts";
import type { PuzzleType } from "../../lib/models/Puzzles";
import { computeSolvedness } from "../../lib/solvedness";
import dismissChatNotifications from "../../methods/dismissChatNotifications";
import type { DingwordGroup } from "../chatNotificationGroups";
import flattenChatContent from "../flattenChatContent";
import Badge from "../rigging/Badge";
import Button from "../rigging/Button";
import CloseButton from "../rigging/CloseButton";
import { tokens } from "../rigging/styling/tokens";
import Toast from "../rigging/Toast";
import CalendarTime from "./CalendarTime";

const StyledDigest = styled(Toast)`
  && {
    display: flex;
    flex-direction: column;
    flex-shrink: 1;
    min-height: 6rem;
    max-height: 50dvh;

    /* lets the digest shrink, and clips it rather than overlapping the next toast */
    overflow: hidden;
  }
`;

const StyledRowList = styled.div`
  overflow-y: auto;
`;

const StyledRow = styled.div`
  padding: 0.5rem 0.75rem;

  &:not(:last-child) {
    border-bottom: 1px solid ${tokens.border};
  }
`;

const StyledRowHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;

  > :first-child {
    margin-right: auto;
  }

  > small {
    white-space: nowrap;
  }
`;

const StyledPreview = styled.div`
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
`;

const DingwordDigestRow = ({
  group,
  hunt,
  puzzle,
  displayNames,
}: {
  group: DingwordGroup;
  hunt: HuntType;
  puzzle: PuzzleType;
  displayNames: Map<string, string>;
}) => {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);

  const { notifications } = group;
  const latest = notifications.at(-1)!;
  const earlier = notifications.slice(0, -1).toReversed();

  const dismiss = useCallback(
    () =>
      dismissChatNotifications.call({
        chatNotificationIds: notifications.map((cn) => cn._id),
      }),
    [notifications],
  );
  const toggleExpanded = useCallback(() => setExpanded((e) => !e), []);

  const renderPreview = (cn: ChatNotificationType) => (
    <StyledPreview key={cn._id}>
      <strong>{displayNames.get(cn.sender) ?? "???"}:</strong>{" "}
      {flattenChatContent(cn.content, displayNames, t)}
    </StyledPreview>
  );

  return (
    <StyledRow>
      <StyledRowHeader>
        <span>
          <Link
            to={`/hunts/${hunt._id}/puzzles/${puzzle._id}`}
            onClick={dismiss}
          >
            {puzzle.title}
          </Link>{" "}
          {computeSolvedness(puzzle) === "solved" && (
            <Badge bg="success">
              {t("notification.dingwords.solved", "Solved")}
            </Badge>
          )}
        </span>
        <small>
          {t("notification.dingwords.matches", {
            count: notifications.length,
          })}
        </small>
        <small>
          <CalendarTime date={latest.timestamp} short />
        </small>
        <CloseButton onClick={dismiss} />
      </StyledRowHeader>
      {renderPreview(latest)}
      {earlier.length > 0 && (
        <>
          <Button
            variant="link"
            size="sm"
            style={{ padding: 0 }}
            onClick={toggleExpanded}
          >
            <FontAwesomeIcon icon={expanded ? faCaretDown : faCaretRight} />{" "}
            {t("notification.dingwords.earlier", "{{count}} earlier", {
              count: earlier.length,
            })}
          </Button>
          {expanded && earlier.map(renderPreview)}
        </>
      )}
    </StyledRow>
  );
};

const DingwordDigest = ({
  groups,
  hunts,
  puzzles,
  displayNames,
}: {
  groups: DingwordGroup[];
  hunts: Map<string, HuntType>;
  puzzles: Map<string, PuzzleType>;
  displayNames: Map<string, string>;
}) => {
  const { t } = useTranslation();

  const visible = groups.flatMap((group) => {
    const hunt = hunts.get(group.hunt);
    const puzzle = puzzles.get(group.puzzle);
    return hunt && puzzle ? [{ group, hunt, puzzle }] : [];
  });
  if (visible.length === 0) {
    return null;
  }

  const dismissAll = () =>
    dismissChatNotifications.call({
      chatNotificationIds: visible.flatMap(({ group }) =>
        group.notifications.map((cn) => cn._id),
      ),
    });

  return (
    <StyledDigest>
      <Toast.Header closeButton={false}>
        <strong>
          {t("notification.dingwords.header", { count: visible.length })}
        </strong>
        <Button
          variant="link"
          size="sm"
          style={{ padding: 0 }}
          onClick={dismissAll}
        >
          {t("notification.dingwords.dismissAll", "Dismiss all")}
        </Button>
      </Toast.Header>
      <StyledRowList>
        {visible.map(({ group, hunt, puzzle }) => (
          <DingwordDigestRow
            key={group.puzzle}
            group={group}
            hunt={hunt}
            puzzle={puzzle}
            displayNames={displayNames}
          />
        ))}
      </StyledRowList>
    </StyledDigest>
  );
};

export default DingwordDigest;
