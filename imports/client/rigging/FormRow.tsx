import styled, { css } from "styled-components";
import { mediaBreakpointDown } from "../components/styling/responsive";
import FormGroup from "./FormGroup";

// A FormGroup with exactly two children, a label and its contents, which are
// side by side if there's room
const FormRow = styled(FormGroup)`
  display: grid;
  grid-template-columns: 1fr 3fr;
  column-gap: 24px;

  > * {
    min-width: 0;
  }

  > label:first-child {
    /* Line up with the text of the control */
    padding-top: 8px;
  }

  ${mediaBreakpointDown(
    "xs",
    css`
      grid-template-columns: 1fr;
    `,
  )}
`;

export default FormRow;
