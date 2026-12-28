import { faCheck } from "@fortawesome/free-solid-svg-icons/faCheck";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import styled, { css } from "styled-components";
import type { PuzzleGroupProgress } from "../../lib/buildPuzzleList";
import { variants } from "../rigging/styling/tokens";
import { mediaBreakpointDown } from "./styling/responsive";

const Status = styled.div`
  position: relative;
  flex: none;
  margin: 4px 8px;
  font-size: 14px;
  line-height: 24px;
  white-space: nowrap;
`;

const CompleteIcon = styled(FontAwesomeIcon)`
  margin-right: 4px;
  color: ${variants.success.accent};
`;

const FullText = styled.span`
  ${mediaBreakpointDown(
    "xs",
    css`
      /* Leave this for screen readers */
      position: absolute;
      width: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    `,
  )}
`;

const ShortText = styled.span`
  display: none;
  ${mediaBreakpointDown(
    "xs",
    css`
      display: inline;
    `,
  )}
`;

function describeProgress(progress: PuzzleGroupProgress, t: TFunction) {
  const { solvedCount, solvableCount, solvedMetaCount, metaCount, complete } =
    progress;
  if (solvedCount === solvableCount && complete) {
    return t("puzzleList.groupStatus.complete", "Complete");
  }
  const solved = t(
    "puzzleList.groupStatus.solved",
    "{{solvedCount}}/{{solvableCount}} solved",
    { solvedCount, solvableCount },
  );
  if (complete) {
    const metaSolved =
      metaCount === 1
        ? t("puzzleList.groupStatus.metaSolved", "Meta solved")
        : t("puzzleList.groupStatus.allMetasSolved", "All metas solved");
    return `${metaSolved} • ${solvedCount}/${solvableCount}`;
  }
  if (metaCount > 1) {
    const metas = t(
      "puzzleList.groupStatus.metas",
      "{{solvedMetaCount}}/{{metaCount}} metas",
      { solvedMetaCount, metaCount },
    );
    return `${metas} • ${solved}`;
  }
  return solved;
}

const PuzzleGroupStatus = ({ progress }: { progress: PuzzleGroupProgress }) => {
  const { t } = useTranslation();
  return (
    <Status>
      {progress.complete && <CompleteIcon icon={faCheck} />}
      <FullText>{describeProgress(progress, t)}</FullText>
      <ShortText aria-hidden>
        {progress.solvedCount}/{progress.solvableCount}
      </ShortText>
    </Status>
  );
};

export default PuzzleGroupStatus;
