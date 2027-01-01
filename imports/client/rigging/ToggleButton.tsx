import type { ReactNode } from "react";
import { use } from "react";
import styled from "styled-components";
import Button, { type ButtonVariant } from "./Button";
import { focusRing } from "./styling/mixins";
import ToggleGroupContext from "./styling/ToggleGroupContext";

const HiddenInput = styled.input`
  position: absolute;
  clip-path: inset(50%);
  pointer-events: none;

  &:focus-visible + * {
    ${focusRing()}
  }
`;

// One option in a ToggleButtonGroup
const ToggleButton = ({
  id,
  value,
  variant,
  children,
}: {
  id: string;
  value: string;
  variant?: ButtonVariant;
  children: ReactNode;
}) => {
  const group = use(ToggleGroupContext);
  if (!group) {
    throw new Error("ToggleButton must be in a ToggleButtonGroup");
  }
  const checked = group.value === value;
  return (
    <>
      <HiddenInput
        id={id}
        type="radio"
        name={group.name}
        value={value}
        checked={checked}
        onChange={() => group.onChange(value)}
      />
      <Button as="label" htmlFor={id} variant={variant} active={checked}>
        {children}
      </Button>
    </>
  );
};

export default ToggleButton;
