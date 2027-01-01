import { createGlobalStyle } from "styled-components";
import { radius, tokens } from "./tokens";

const emojiFonts = `"Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji"`;

export const monospace = `"Platform Emoji", "Source Code Pro", "Consolas", "Monaco", monospace, ${emojiFonts}`;

// Smooths over browser defaults, and styles plain HTML elements
const BaseStyles = createGlobalStyle`
  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }

  body {
    margin: 0;
    font-family: "Platform Emoji", "Source Sans Pro", "Helvetica Neue", "Helvetica", "Arial", sans-serif, ${emojiFonts};
    font-size: 16px;
    line-height: 1.5;
    color: ${tokens.text};
    background-color: ${tokens.body};
    text-size-adjust: 100%;
    -webkit-tap-highlight-color: transparent;
  }

  h1,
  h2,
  h3,
  h4,
  h5,
  h6 {
    margin: 0 0 8px;
    font-weight: 500;
    line-height: 1.2;
  }

  h1 {
    font-size: 40px;
  }

  h2 {
    font-size: 32px;
  }

  h3 {
    font-size: 28px;
  }

  h4 {
    font-size: 24px;
  }

  h5 {
    font-size: 20px;
  }

  h6 {
    font-size: 16px;
  }

  @media (width < 768px) {
    h1 {
      font-size: 32px;
    }

    h2 {
      font-size: 28px;
    }

    h3 {
      font-size: 24px;
    }
  }

  p,
  ul,
  ol,
  dl,
  pre,
  blockquote {
    margin: 0 0 16px;
  }

  ul,
  ol {
    padding-left: 32px;
  }

  ul ul,
  ul ol,
  ol ul,
  ol ol {
    margin-bottom: 0;
  }

  dt {
    font-weight: 700;
  }

  dd {
    margin: 0 0 8px;
  }

  hr {
    margin: 16px 0;
    border: 0;
    border-top: 1px solid ${tokens.border};
  }

  b,
  strong {
    font-weight: bolder;
  }

  small {
    font-size: 0.875em;
  }

  a {
    color: ${tokens.link};
    text-decoration: none;

    &:hover {
      color: ${tokens.linkHover};
      text-decoration: underline;
    }
  }

  pre,
  code,
  kbd,
  samp {
    font-family: ${monospace};
    font-size: 0.875em;
  }

  pre {
    display: block;
    overflow: auto;
  }

  code {
    color: ${tokens.code};
    overflow-wrap: break-word;

    pre &,
    a & {
      color: inherit;
    }
  }

  pre code {
    font-size: inherit;
    overflow-wrap: normal;
  }

  kbd {
    padding: 2px 6px;
    border-radius: ${radius.sm};
    color: ${tokens.body};
    background-color: ${tokens.text};
  }

  img,
  svg {
    vertical-align: middle;
  }

  table {
    border-collapse: collapse;
  }

  th {
    text-align: inherit;
  }

  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  button,
  input,
  select,
  textarea {
    margin: 0;
    font-family: inherit;
    font-size: inherit;
    line-height: inherit;
  }

  button,
  select {
    text-transform: none;
  }

  button:not(:disabled),
  [type="file"]::file-selector-button {
    cursor: pointer;
  }

  textarea {
    resize: vertical;
  }

  summary {
    display: list-item;
  }

  iframe {
    border: 0;
  }

  [hidden] {
    display: none !important;
  }
`;

export default BaseStyles;
