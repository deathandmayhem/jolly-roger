import styled from "styled-components";

const InputGroup = styled.div`
  display: flex;
  align-items: stretch;
  width: 100%;

  > :not(button) {
    flex: 1 1 auto;
    width: 1%;
    min-width: 0;
  }

  > :not(:last-child) {
    border-start-end-radius: 0;
    border-end-end-radius: 0;
  }

  > :not(:first-child) {
    margin-left: -1px;
    border-start-start-radius: 0;
    border-end-start-radius: 0;
  }

  /* Neighbors overlap by a border's width, so keep the focus ring on top */
  > :focus-within {
    z-index: 1;
  }
`;

export default InputGroup;
