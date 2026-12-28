import type { ComponentPropsWithRef, ReactNode } from "react";
import { use } from "react";
import styled, { css } from "styled-components";
import FormGroupContext from "./styling/FormGroupContext";
import { focusRing } from "./styling/mixins";
import { radius, tokens, variants } from "./styling/tokens";

const Container = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-height: 24px;

  /* Lines up with the input even when the text is small */
  line-height: 24px;
`;

const switchStyle = css`
  appearance: none;
  width: 32px;
  border: 1px solid ${tokens.mutedText};
  border-radius: 8px;
  background-color: ${tokens.body};
  cursor: pointer;

  &::before {
    content: "";
    display: block;
    width: 10px;
    height: 10px;
    margin: 2px;
    border-radius: 50%;
    background-color: ${tokens.mutedText};
  }

  &:checked {
    border-color: ${variants.primary.base};
    background-color: ${variants.primary.base};

    &::before {
      background-color: ${variants.primary.on};
      transform: translateX(16px);
    }
  }

  &:disabled {
    cursor: default;
    opacity: 0.5;
  }

  @media (prefers-reduced-motion: no-preference) {
    transition: background-color 0.15s ease-out;

    &::before {
      transition: transform 0.15s ease-out;
    }
  }
`;

const Input = styled.input<{ $switch: boolean }>`
  flex: 0 0 auto;
  width: 16px;
  height: 16px;
  margin: 4px 0;
  border-radius: ${radius.sm};
  accent-color: ${variants.primary.base};
  ${({ $switch }) => $switch && switchStyle}

  &:focus-visible {
    ${focusRing()}
  }
`;

// A checkbox, radio button, or on/off switch, with a label unless it's provided
// elsewhere
const FormCheck = ({
  id,
  label,
  type = "checkbox",
  className,
  ...props
}: {
  label?: ReactNode;
  type?: "checkbox" | "radio" | "switch";
} & Omit<ComponentPropsWithRef<"input">, "type">) => {
  const controlId = use(FormGroupContext);
  return (
    <Container className={className}>
      <Input
        $switch={type === "switch"}
        type={type === "switch" ? "checkbox" : type}
        role={type === "switch" ? "switch" : undefined}
        id={id ?? controlId}
        {...props}
      />
      {label && <label htmlFor={id ?? controlId}>{label}</label>}
    </Container>
  );
};

export default FormCheck;
