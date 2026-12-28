import type { ComponentPropsWithRef } from "react";
import { use } from "react";
import styled from "styled-components";
import FormGroupContext from "./styling/FormGroupContext";

const StyledLabel = styled.label`
  display: inline-block;
  margin-bottom: 8px;
`;

const FormLabel = (props: ComponentPropsWithRef<"label">) => {
  const controlId = use(FormGroupContext);
  return <StyledLabel htmlFor={controlId} {...props} />;
};

export default FormLabel;
