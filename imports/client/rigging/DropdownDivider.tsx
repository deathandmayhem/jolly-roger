import styled from "styled-components";
import { tokens } from "./styling/tokens";

const DropdownDivider = styled.hr`
  margin: 8px 0;
  border: 0;
  border-top: 1px solid ${tokens.border};
`;

export default DropdownDivider;
