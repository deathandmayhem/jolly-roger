import styled from "styled-components";

// ToggleButton renders a hidden <input> before each of its buttons, so we need
// to ignore those when deciding which button is first
const ButtonGroup = styled.div.attrs(({ role = "group" }) => ({ role }))`
  position: relative;
  display: inline-flex;
  vertical-align: middle;

  > :not(input) {
    flex: 1 1 auto;
  }

  > :not(:last-child) {
    border-start-end-radius: 0;
    border-end-end-radius: 0;
  }

  > :not(input) ~ :not(input) {
    margin-left: -1px;
    border-start-start-radius: 0;
    border-end-start-radius: 0;
  }

  /* Neighbors overlap by a border's width, so keep the interesting one on top */
  > :hover,
  > :active,
  > :focus-visible,
  > :focus-visible + *,
  > :checked + * {
    z-index: 1;
  }
`;

export default ButtonGroup;
