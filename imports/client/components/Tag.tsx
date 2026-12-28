import { faAlignJustify } from "@fortawesome/free-solid-svg-icons/faAlignJustify";
import { faCopy } from "@fortawesome/free-solid-svg-icons/faCopy";
import { faTimes } from "@fortawesome/free-solid-svg-icons/faTimes";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import styled, { css } from "styled-components";
import { indexedById } from "../../lib/listUtils";
import type { PuzzleType } from "../../lib/models/Puzzles";
import type { TagType } from "../../lib/models/Tags";
import { sortPuzzlesByRelevanceWithinPuzzleGroup } from "../../lib/puzzle-sort-and-group";
import Button from "../rigging/Button";
import OverlayTrigger from "../rigging/OverlayTrigger";
import Popover from "../rigging/Popover";
import CopyToClipboardButton from "./CopyToClipboardButton";
import { removePunctuation } from "./PuzzleAnswer";
import RelatedPuzzleTable from "./RelatedPuzzleTable";

const RemoveTagButton = styled(Button)`
  height: 16px;
  width: 16px;
  line-height: 10px;
  font-size: 10px;
  padding: 0;
  margin: 0 0 0 6px;
`;

const RelatedPuzzlePopoverHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
`;

const RelatedPuzzlePopoverControls = styled.div`
  align-self: start;
  margin-left: 8px;
  flex: 0 0 auto;

  > * {
    margin-left: 8px;
  }
`;

const StyledPopover = styled(Popover)`
  max-width: var(--available-width);
`;

const TagDiv = styled.div<{
  $popoverCapable: boolean;
  $isAdministrivia: boolean;
  $isMeta: boolean;
  $isGroup: boolean;
  $isMetaFor: boolean;
  $isNeeds: boolean;
  $isPriority: boolean;
}>`
  display: inline-flex;
  align-items: center;
  line-height: 24px;
  margin: 4px 4px 4px 0;
  padding: 0 6px;
  border-radius: 4px;
  background-color: #ddd;
  color: #000;
  ${({ $popoverCapable }) =>
    $popoverCapable &&
    css`
      cursor: default;
    `}
  ${({ $isAdministrivia }) =>
    $isAdministrivia &&
    css`
      background-color: #d9b8ff;
    `}
  ${({ $isMeta }) =>
    $isMeta &&
    css`
      background-color: #ffb870;
    `}
  ${({ $isGroup }) =>
    $isGroup &&
    css`
      background-color: #7fffff;
    `}
  ${({ $isMetaFor }) =>
    $isMetaFor &&
    css`
      background-color: #ffb0b0;
    `}
  ${({ $isNeeds }) =>
    $isNeeds &&
    css`
      background-color: #ff4040;
    `}
  ${({ $isPriority }) =>
    $isPriority &&
    css`
      background-color: #aaf;
    `}
`;

const TagLink = styled(Link)`
  &,
  &:active,
  &:focus,
  &:hover {
    color: #000;
    text-decoration: none;
  }
`;

// Calculate the tag name to use when determining related puzzles
// There may be more cases here in the future
function getRelatedPuzzlesSharedTagName(name: string) {
  if (name.lastIndexOf("meta-for:", 0) === 0) {
    return `group:${name.slice("meta-for:".length)}`;
  }
  return name;
}

interface BaseTagProps {
  tag: TagType;
  // if present, show a dismiss button
  onRemove?: (tagId: string) => void;
  linkToSearch: boolean;
}

interface DoNotPopoverRelatedProps {
  popoverRelated: false;
}

interface PopoverRelatedProps {
  popoverRelated: true;
  allPuzzles: PuzzleType[];
  allTags: TagType[];
}

type TagProps = BaseTagProps & (DoNotPopoverRelatedProps | PopoverRelatedProps);

const popoverTrigger: ("hover" | "click")[] = ["hover", "click"];

const Tag = (props: TagProps) => {
  const [showPopover, setShowPopover] = useState(false);
  const [segmentAnswers, setSegmentAnswers] = useState(false);

  const doHidePopover = useCallback(() => {
    setShowPopover(false);
  }, []);

  const toggleSegmentAnswers = useCallback(() => {
    setSegmentAnswers(!segmentAnswers);
  }, [segmentAnswers]);

  useEffect(() => {
    // Necessary to ensure the popover closes when entering the iframe on
    // devices that don't support hover
    window.addEventListener("blur", doHidePopover);
    return () => {
      window.removeEventListener("blur", doHidePopover);
    };
  }, [doHidePopover]);

  const { onRemove, tag } = props;
  const onRemoveCb = useCallback(() => {
    if (onRemove) {
      onRemove(tag._id);
    }
  }, [onRemove, tag._id]);

  const allTagsIfPresent = props.popoverRelated ? props.allTags : undefined;
  const allPuzzlesIfPresent = props.popoverRelated
    ? props.allPuzzles
    : undefined;
  const getRelatedPuzzles = useCallback(() => {
    if (!allTagsIfPresent || !allPuzzlesIfPresent) {
      return [];
    }
    const sharedTagName = getRelatedPuzzlesSharedTagName(props.tag.name);
    const sharedTag = allTagsIfPresent.find((t) => t.name === sharedTagName);
    return sharedTag
      ? allPuzzlesIfPresent.filter((p) => p.tags.includes(sharedTag._id))
      : [];
  }, [props.tag.name, allTagsIfPresent, allPuzzlesIfPresent]);

  const relatedPuzzlesForClipboard = useCallback(() => {
    if (!allTagsIfPresent) {
      return "";
    }
    const tagIndex = indexedById(allTagsIfPresent);
    const sharedTagName = getRelatedPuzzlesSharedTagName(props.tag.name);
    const sharedTag = allTagsIfPresent.find((t) => t.name === sharedTagName);
    const relatedPuzzles = sortPuzzlesByRelevanceWithinPuzzleGroup(
      getRelatedPuzzles(),
      sharedTag ? [sharedTag] : [],
      tagIndex,
    );
    const clipboardData = relatedPuzzles
      .map((puzzle) => {
        const minRowCnt =
          puzzle.expectedAnswerCount >= 1 ? puzzle.expectedAnswerCount : 1;
        const missingCnt =
          minRowCnt > puzzle.answers.length
            ? minRowCnt - puzzle.answers.length
            : 0;
        const answers = puzzle.answers.concat(
          Array.from({ length: missingCnt }, () => ""),
        );
        return answers
          .map((answer) => {
            const formattedAnswer = segmentAnswers
              ? removePunctuation(answer)
              : answer;
            return `${puzzle.title}\t${formattedAnswer}`;
          })
          .join("\n");
      })
      .join("\n");
    return clipboardData;
  }, [props.tag.name, allTagsIfPresent, getRelatedPuzzles, segmentAnswers]);

  const name = props.tag.name;
  const isAdministrivia = name === "administrivia";
  const isMeta = name === "is:meta" || name === "is:metameta";
  const isGroup = name.lastIndexOf("group:", 0) === 0;
  const isMetaFor = name.lastIndexOf("meta-for:", 0) === 0;
  const isNeeds = name.lastIndexOf("needs:", 0) === 0;
  const isPriority = name.lastIndexOf("priority:", 0) === 0;

  // Browsers won't word-break on hyphens, so suggest
  // Use wbr instead of zero-width space to make copy-paste reasonable
  const nameWithBreaks: (string | React.JSX.Element)[] = [];
  name.split(":").forEach((part, i, arr) => {
    const withColon = i < arr.length - 1;
    nameWithBreaks.push(`${part}${withColon ? ":" : ""}`);
    if (withColon) {
      nameWithBreaks.push(<wbr key={`wbr-${i}-${part}`} />);
    }
  });
  let title;
  if (props.linkToSearch) {
    title = (
      <TagLink
        to={{
          pathname: `/hunts/${props.tag.hunt}/puzzles`,
          search: `q=${props.tag.name}`,
        }}
      >
        {nameWithBreaks}
      </TagLink>
    );
  } else {
    title = nameWithBreaks;
  }

  const tagElement = (
    <TagDiv
      data-tag-name={props.tag.name}
      $popoverCapable={props.popoverRelated}
      $isAdministrivia={isAdministrivia}
      $isMeta={isMeta}
      $isGroup={isGroup}
      $isMetaFor={isMetaFor}
      $isNeeds={isNeeds}
      $isPriority={isPriority}
    >
      {title}
      {props.onRemove && (
        <RemoveTagButton variant="danger" onClick={onRemoveCb}>
          <FontAwesomeIcon icon={faTimes} />
        </RemoveTagButton>
      )}
    </TagDiv>
  );

  const { t } = useTranslation();
  if (props.popoverRelated) {
    const sharedTagName = getRelatedPuzzlesSharedTagName(props.tag.name);
    const relatedPuzzles = getRelatedPuzzles();
    const respaceButtonVariant = segmentAnswers
      ? "secondary"
      : "outline-secondary";
    const popover = (
      <StyledPopover>
        <Popover.Header>
          <RelatedPuzzlePopoverHeader>
            {sharedTagName}
            <RelatedPuzzlePopoverControls>
              <Button
                variant={respaceButtonVariant}
                size="sm"
                onClick={toggleSegmentAnswers}
              >
                <FontAwesomeIcon icon={faAlignJustify} />
                {"    "}
                Respace
              </Button>
              <CopyToClipboardButton
                variant="secondary"
                size="sm"
                text={relatedPuzzlesForClipboard}
              >
                <FontAwesomeIcon icon={faCopy} />
                {"    "}
                {t("common.copy", "Copy")}
              </CopyToClipboardButton>
            </RelatedPuzzlePopoverControls>
          </RelatedPuzzlePopoverHeader>
        </Popover.Header>
        <Popover.Body>
          <RelatedPuzzleTable
            relatedPuzzles={relatedPuzzles}
            allTags={props.allTags}
            sharedTag={props.tag}
            segmentAnswers={segmentAnswers}
          />
        </Popover.Body>
      </StyledPopover>
    );
    return (
      <OverlayTrigger
        placement="bottom"
        overlay={popover}
        trigger={popoverTrigger}
        onToggle={setShowPopover}
        show={showPopover}
      >
        {tagElement}
      </OverlayTrigger>
    );
  } else {
    return tagElement;
  }
};

export default Tag;
