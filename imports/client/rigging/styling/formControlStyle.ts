import { css } from "styled-components";
import { focusRing } from "./mixins";
import { radius, tokens, variants } from "./tokens";

// Including the border, a single line is 40px tall, just like a Button
const formControlStyle = css`
  display: block;
  width: 100%;
  padding: 7px 12px;
  border: 1px solid ${tokens.border};
  border-radius: ${radius.md};
  font-size: 16px;
  line-height: 24px;
  color: ${tokens.text};
  background-color: ${tokens.body};
  appearance: none;

  &::placeholder {
    color: ${tokens.mutedText};
    opacity: 1;
  }

  &:focus {
    border-color: ${variants.primary.accent};
    ${focusRing()}
  }

  &:disabled {
    background-color: ${tokens.inset};
    opacity: 1;
  }

  &[aria-invalid="true"] {
    border-color: ${variants.danger.accent};

    &:focus {
      ${focusRing(variants.danger.base)}
    }
  }

  &[type="file"] {
    overflow: hidden;

    &::file-selector-button {
      margin: -7px 12px -7px -12px;
      padding: 7px 12px;
      border: 0;
      border-inline-end: 1px solid ${tokens.border};
      color: ${tokens.text};
      background-color: ${tokens.inset};
    }
  }
`;

export default formControlStyle;
