import type { ReactNode } from "react";
import styled from "styled-components";
import { focusRing } from "./styling/mixins";
import { radius, tokens } from "./styling/tokens";

const StyledDetails = styled.details`
  border: 1px solid ${tokens.border};
  border-radius: ${radius.md};

  & + & {
    margin-top: 8px;
  }

  > summary {
    padding: 11px 16px;
    border-radius: inherit;
    cursor: pointer;

    &:hover {
      background-color: ${tokens.hover};
    }

    &:focus-visible {
      ${focusRing()}
    }
  }
`;

const Body = styled.div`
  padding: 16px 16px 15px;
  border-top: 1px solid ${tokens.border};
`;

// A section that's collapsed until you click on its summary
const Details = ({
  summary,
  children,
}: {
  summary: ReactNode;
  children: ReactNode;
}) => (
  <StyledDetails>
    <summary>{summary}</summary>
    <Body>{children}</Body>
  </StyledDetails>
);

export default Details;
