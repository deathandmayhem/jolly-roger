import styled, { css } from "styled-components";
import { tokens } from "./styling/tokens";

// Set action if clicking on the item does something
const ListGroupItem = styled.div.withConfig({
  shouldForwardProp: (prop) => prop !== "action",
})<{ action?: boolean }>`
  display: block;

  /* Leaves room for borders: the list's own at the top of the first item, and
     either a divider or the list's own at the bottom of the rest */
  padding: 8px 16px 7px;
  color: ${tokens.text};

  &:first-child {
    padding-top: 7px;
  }

  &:not(:last-child) {
    border-bottom: 1px solid ${tokens.border};
  }

  ${({ action }) =>
    action &&
    css`
      text-decoration: none;

      &:hover,
      &:focus-visible {
        color: ${tokens.text};
        text-decoration: none;
        background-color: ${tokens.hover};
      }
    `}
`;

export default ListGroupItem;
