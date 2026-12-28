import type { ComponentPropsWithRef } from "react";
import styled, { css } from "styled-components";
import { tokens } from "./styling/tokens";

const StyledTable = styled.table<{ $hover: boolean; $small: boolean }>`
  width: 100%;
  margin-bottom: 16px;
  vertical-align: top;

  th,
  td {
    padding: ${({ $small }) => ($small ? "4px 4px 3px" : "8px 8px 7px")};
    border-bottom: 1px solid ${tokens.border};
  }

  ${({ $hover }) =>
    $hover &&
    css`
      tbody tr:hover > * {
        box-shadow: inset 0 0 0 9999px ${tokens.hover};
      }
    `}
`;

const Scroller = styled.div`
  overflow-x: auto;
`;

const Table = ({
  hover = false,
  responsive = false,
  size,
  ...props
}: {
  hover?: boolean;
  // Scroll horizontally instead of overflowing the page
  responsive?: boolean;
  size?: "sm";
} & ComponentPropsWithRef<"table">) => {
  const table = (
    <StyledTable $hover={hover} $small={size === "sm"} {...props} />
  );
  return responsive ? <Scroller>{table}</Scroller> : table;
};

export default Table;
