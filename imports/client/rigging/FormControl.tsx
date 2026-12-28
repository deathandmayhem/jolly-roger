import type { ChangeEventHandler, ComponentPropsWithRef } from "react";
import { use } from "react";
import styled from "styled-components";
import FormGroupContext from "./styling/FormGroupContext";
import formControlStyle from "./styling/formControlStyle";

const StyledInput = styled.input`
  ${formControlStyle}
`;

export interface FormControlProps
  extends Omit<ComponentPropsWithRef<"input">, "onChange"> {
  as?: "input" | "textarea";
  isInvalid?: boolean;
  // Only for textareas
  rows?: number;
  onChange?: ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>;
}

const FormControl = ({ isInvalid, ...props }: FormControlProps) => {
  const controlId = use(FormGroupContext);
  return (
    <StyledInput
      id={controlId}
      aria-invalid={isInvalid ? true : undefined}
      {...props}
    />
  );
};

export default FormControl;
