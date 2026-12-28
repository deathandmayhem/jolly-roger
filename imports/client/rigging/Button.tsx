import type { ComponentPropsWithRef } from "react";
import styled, { css } from "styled-components";
import { focusRing } from "./styling/mixins";
import { type Color, tokens, variants } from "./styling/tokens";

export type ButtonVariant = Color | `outline-${Color}` | "link";

// Including the border, these are 32px, 40px, and 48px tall
const sizes = {
  sm: css`
    padding: 5px 8px;
    border-radius: 4px;
    font-size: 14px;
    line-height: 20px;
  `,
  md: css`
    padding: 7px 12px;
    border-radius: 6px;
    font-size: 16px;
    line-height: 24px;
  `,
  lg: css`
    padding: 8px 16px;
    border-radius: 8px;
    font-size: 20px;
    line-height: 30px;
  `,
};

const solidStyle = (color: Color, active: boolean) => {
  const { base, on } = variants[color];
  // Darkening a dark button isn't very noticeable
  const shade = color === "dark" ? "white" : "black";
  const shaded = (amount: number) => css`
    background-color: color-mix(in srgb, ${base}, ${shade} ${amount}%);
    border-color: color-mix(in srgb, ${base}, ${shade} ${amount}%);
  `;
  return css`
    color: ${on};
    background-color: ${base};
    border-color: ${base};

    &:hover,
    &:focus-visible {
      color: ${on};
      ${shaded(15)}
    }

    &:focus-visible {
      ${focusRing(`color-mix(in srgb, ${base}, ${on} 15%)`)}
    }

    &&:active {
      ${shaded(25)}
    }

    ${
      active &&
      css`
      && {
        ${shaded(25)}
      }
    `
    }
  `;
};

const outlineStyle = (color: Color, active: boolean) => {
  const { base, on, accent } = variants[color];
  const filled = css`
    color: ${on};
    background-color: ${base};
  `;
  return css`
    color: ${accent};
    background-color: transparent;
    border-color: ${accent};

    &:hover,
    &:focus-visible {
      color: ${accent};
      background-color: color-mix(in srgb, ${accent} 20%, transparent);
    }

    &:focus-visible {
      ${focusRing(accent)}
    }

    &&:active {
      ${filled}
    }

    ${
      active &&
      css`
      && {
        ${filled}
      }
    `
    }
  `;
};

const linkStyle = css`
  color: ${tokens.link};
  background-color: transparent;
  border-color: transparent;

  &:hover,
  &:focus-visible {
    color: ${tokens.linkHover};
    text-decoration: underline;
  }

  &:focus-visible {
    ${focusRing()}
  }

  &:disabled {
    color: ${tokens.mutedText};
  }
`;

// Spelled out so that TypeScript can tell that whatever reaches the default case
// is a Color. Adding a Color without a case here is a type error.
const variantStyle = (variant: ButtonVariant, active: boolean) => {
  switch (variant) {
    case "link":
      return linkStyle;
    case "outline-primary":
      return outlineStyle("primary", active);
    case "outline-secondary":
      return outlineStyle("secondary", active);
    case "outline-success":
      return outlineStyle("success", active);
    case "outline-info":
      return outlineStyle("info", active);
    case "outline-warning":
      return outlineStyle("warning", active);
    case "outline-danger":
      return outlineStyle("danger", active);
    case "outline-light":
      return outlineStyle("light", active);
    case "outline-dark":
      return outlineStyle("dark", active);
    default:
      return solidStyle(variant, active);
  }
};

interface ButtonStyleProps {
  variant?: ButtonVariant;
  size?: keyof typeof sizes;
  active?: boolean;
}

const styleProps = new Set(["variant", "size", "active"]);

const Button = styled.button
  .withConfig({ shouldForwardProp: (prop) => !styleProps.has(prop) })
  .attrs<ButtonStyleProps>(({ as = "button", type }) => ({
    // Browsers default to "submit", which is rarely what we want
    type: type ?? (as === "button" ? "button" : undefined),
  }))`
  display: inline-block;
  border: 1px solid;
  text-align: center;
  text-decoration: none;
  vertical-align: middle;
  cursor: pointer;
  user-select: none;
  transition:
    color 0.15s ease-in-out,
    background-color 0.15s ease-in-out,
    border-color 0.15s ease-in-out,
    box-shadow 0.15s ease-in-out;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }

  &:hover {
    text-decoration: none;
  }

  &:disabled {
    pointer-events: none;
    opacity: 0.65;
  }

  ${({ size = "md" }) => sizes[size]}
  ${({ variant = "primary", active = false }) => variantStyle(variant, active)}
`;

export type ButtonProps = ComponentPropsWithRef<typeof Button>;

export default Button;
