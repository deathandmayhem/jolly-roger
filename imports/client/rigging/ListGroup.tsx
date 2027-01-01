import styled from "styled-components";
import { radius, tokens } from "./styling/tokens";

const ListGroup = styled.div`
  display: flex;
  flex-direction: column;
  border: 1px solid ${tokens.border};
  border-radius: ${radius.md};
  overflow: hidden;
`;

export default ListGroup;
