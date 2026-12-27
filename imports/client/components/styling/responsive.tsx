import { css } from "styled-components";

export type Breakpoint = "xs" | "sm" | "md" | "lg" | "xl";

// For each size, the width at which the next larger size begins. As long as we
// still use Bootstrap's stylesheet, these need to match its $grid-breakpoints.
const upperBounds = {
  xs: "576px",
  sm: "768px",
  md: "992px",
  lg: "1200px",
} satisfies Partial<Record<Breakpoint, string>>;

export function mediaBreakpointDown(
  size: keyof typeof upperBounds,
  body: ReturnType<typeof css>,
) {
  return css`
    /* stylelint-disable-next-line media-query-no-invalid */
    @media (width < ${upperBounds[size]}) {
      ${body}
    }
  `;
}
