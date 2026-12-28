import BootstrapInputGroup from "react-bootstrap/InputGroup";
import styled from "styled-components";

const InputGroup = styled(BootstrapInputGroup)`
  /* Keep the focus ring above neighboring inputs, which Bootstrap only does for
     its own buttons */
  > button:focus-visible {
    z-index: 5;
  }
`;

export default InputGroup;
