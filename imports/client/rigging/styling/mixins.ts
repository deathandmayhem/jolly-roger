import { css, keyframes } from "styled-components";
import { radius, tokens, variants } from "./tokens";

export const focusRing = (color = variants.primary.base) => css`
  outline: 0;
  box-shadow: 0 0 0 4px color-mix(in srgb, ${color} 50%, transparent);
`;

const fade = keyframes`
  from {
    opacity: 0;
  }
`;

export const fadeIn = css`
  @media (prefers-reduced-motion: no-preference) {
    animation: ${fade} 0.15s ease-out;
  }
`;

// Things that float above the page
export const raised = css`
  color: ${tokens.text};
  background-color: ${tokens.surface};
  border: 1px solid ${tokens.border};
  border-radius: ${radius.lg};
  box-shadow: 0 8px 16px ${tokens.shadow};
`;
