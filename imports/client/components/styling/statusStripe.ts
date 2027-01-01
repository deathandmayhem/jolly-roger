import { css } from "styled-components";
import type { Solvedness } from "../../../lib/solvedness";

// One piece of the stripe down the left edge of a group of puzzles
export const statusStripe = (status: Solvedness | undefined) => css`
  position: relative;

  &::before {
    content: "";
    position: absolute;
    inset: 0 auto 0 0;
    width: 4px;
    background-color: ${({ theme }) =>
      status
        ? theme.colors.puzzleStripe[status]
        : theme.colors.puzzleGroupBorder};
  }
`;
