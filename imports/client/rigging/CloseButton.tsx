import type { ComponentPropsWithRef } from "react";
import styled from "styled-components";
import { focusRing } from "./styling/mixins";

const StyledCloseButton = styled.button`
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  color: inherit;
  background: transparent;
  cursor: pointer;
  opacity: 0.6;

  &:hover {
    opacity: 1;
  }

  &:focus-visible {
    opacity: 1;
    ${focusRing()}
  }
`;

const CloseButton = (props: ComponentPropsWithRef<"button">) => (
  <StyledCloseButton type="button" aria-label="Close" {...props}>
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path
        d="M1 1 13 13M13 1 1 13"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  </StyledCloseButton>
);

export default CloseButton;
