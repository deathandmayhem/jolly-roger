import type { ComponentPropsWithRef } from "react";
import styled from "styled-components";
import { type Color, radius, variants } from "./styling/tokens";

const StyledBadge = styled.span<{ $color: Color }>`
  display: inline-block;
  padding: 4px 8px;
  border-radius: ${radius.md};
  font-size: 0.75em;
  font-weight: 700;
  line-height: 1;
  text-align: center;
  white-space: nowrap;
  vertical-align: baseline;
  color: ${({ $color }) => variants[$color].on};
  background-color: ${({ $color }) => variants[$color].base};
`;

const Badge = ({
  bg = "primary",
  ...props
}: { bg?: Color } & ComponentPropsWithRef<"span">) => (
  <StyledBadge $color={bg} {...props} />
);

export default Badge;
