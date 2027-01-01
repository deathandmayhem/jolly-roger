import type { ComponentPropsWithRef, ReactNode } from "react";
import { use } from "react";
import styled from "styled-components";
import FormGroupContext from "./styling/FormGroupContext";
import { focusRing } from "./styling/mixins";
import { radius, variants } from "./styling/tokens";

const Container = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-height: 24px;
`;

const Checkbox = styled.input`
  flex: 0 0 auto;
  width: 16px;
  height: 16px;
  margin: 4px 0;
  border-radius: ${radius.sm};
  accent-color: ${variants.primary.base};

  &:focus-visible {
    ${focusRing()}
  }
`;

// A checkbox, with a label unless it's provided elsewhere
const FormCheck = ({
  id,
  label,
  className,
  ...props
}: { label?: ReactNode } & Omit<ComponentPropsWithRef<"input">, "type">) => {
  const controlId = use(FormGroupContext);
  return (
    <Container className={className}>
      <Checkbox type="checkbox" id={id ?? controlId} {...props} />
      {label && <label htmlFor={id ?? controlId}>{label}</label>}
    </Container>
  );
};

export default FormCheck;
