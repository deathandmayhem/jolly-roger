import { createGlobalStyle } from "styled-components";
import { darkVariables, lightVariables } from "./tokens";

const ThemeVariables = createGlobalStyle`
  :root,
  [data-theme="light"] {
    ${lightVariables}
    color-scheme: light;
  }

  [data-theme="dark"] {
    ${darkVariables}
    color-scheme: dark;
  }
`;

export default ThemeVariables;
