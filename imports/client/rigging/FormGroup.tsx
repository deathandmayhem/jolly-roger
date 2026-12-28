import type { CSSProperties, ReactNode } from "react";
import styled from "styled-components";
import FormGroupContext from "./styling/FormGroupContext";

const StyledFormGroup = styled.div`
  margin-bottom: 16px;
`;

interface FormGroupProps {
  // Used as the ID of the FormControl (or similar) in this group, and to
  // associate the FormLabel with it
  controlId?: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

const FormGroup = ({
  controlId,
  className,
  style,
  children,
}: FormGroupProps) => (
  <FormGroupContext value={controlId}>
    <StyledFormGroup className={className} style={style}>
      {children}
    </StyledFormGroup>
  </FormGroupContext>
);

export default FormGroup;
