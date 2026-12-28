import type { ComponentPropsWithRef } from "react";
import { use } from "react";
import styled from "styled-components";
import FormGroupContext from "./styling/FormGroupContext";
import formControlStyle from "./styling/formControlStyle";

// Draw the arrow with gradients, since an SVG background can't use currentColor
const StyledSelect = styled.select`
  ${formControlStyle}
  padding-right: 36px;
  background-image:
    linear-gradient(45deg, transparent 50%, currentcolor 50%),
    linear-gradient(-45deg, transparent 50%, currentcolor 50%);
  background-position:
    right 17px center,
    right 12px center;
  background-size: 5px 5px;
  background-repeat: no-repeat;
`;

const FormSelect = (props: ComponentPropsWithRef<"select">) => {
  const controlId = use(FormGroupContext);
  return <StyledSelect id={controlId} {...props} />;
};

export default FormSelect;
