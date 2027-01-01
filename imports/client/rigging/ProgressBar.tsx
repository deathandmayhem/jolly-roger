import styled, { css } from "styled-components";
import { type Color, radius, tokens, variants } from "./styling/tokens";

const StyledProgress = styled.progress<{ $color: Color }>`
  display: block;
  width: 100%;
  height: 16px;
  border: 0;
  border-radius: ${radius.md};
  overflow: hidden;
  appearance: none;
  background-color: ${tokens.inset};

  ${({ $color }) => {
    const bar = css`
      background-color: ${variants[$color].base};
      transition: width 0.6s ease;
    `;
    // Browsers ignore a whole rule if they don't recognize one of its selectors
    return css`
      &::-webkit-progress-bar {
        background-color: transparent;
      }

      &::-webkit-progress-value {
        ${bar}
      }

      &::-moz-progress-bar {
        ${bar}
      }
    `;
  }}
`;

const ProgressBar = ({
  now,
  variant = "primary",
  className,
  "aria-label": label,
}: {
  // From 0 to 100
  now: number;
  variant?: Color;
  className?: string;
  "aria-label"?: string;
}) => (
  <StyledProgress
    className={className}
    $color={variant}
    aria-label={label}
    value={now}
    max={100}
  />
);

export default ProgressBar;
