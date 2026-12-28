import { useListItem } from "@floating-ui/react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { Link } from "react-router";
import styled, { css } from "styled-components";
import { useDropdown } from "./styling/DropdownContext";
import { tokens, variants } from "./styling/tokens";

const itemStyle = ({ $selected }: { $selected: boolean }) => css`
  display: block;
  width: 100%;
  padding: 4px 16px;
  border: 0;
  text-align: start;
  text-decoration: none;
  white-space: nowrap;
  color: ${tokens.text};
  background: none;

  &:hover,
  &:focus {
    outline: 0;
    color: ${tokens.text};
    text-decoration: none;
    background-color: ${tokens.hover};
  }

  ${
    $selected &&
    css`
      &,
      &:hover,
      &:focus {
        color: ${variants.primary.on};
        background-color: ${variants.primary.base};
      }

      &:focus {
        box-shadow: inset 0 0 0 2px ${variants.primary.on};
      }
    `
  }
`;

const ItemButton = styled.button<{ $selected: boolean }>`
  ${itemStyle}
`;

const ItemLink = styled(Link)<{ $selected: boolean }>`
  ${itemStyle}
`;

interface BaseProps {
  // Whether this is the current choice
  active?: boolean;
  onClick?: () => void;
  children: ReactNode;
}

type DropdownItemProps = BaseProps &
  // A URL, if this is a link instead of an action
  (
    | ({ to: string } & Pick<
        ComponentPropsWithoutRef<typeof Link>,
        "target" | "rel"
      >)
    | { to?: undefined }
  );

const DropdownItem = ({
  active = false,
  onClick,
  ...props
}: DropdownItemProps) => {
  const { close, activeIndex, getItemProps } = useDropdown();
  const { ref, index } = useListItem();
  const itemProps = {
    ref,
    role: "menuitem",
    tabIndex: activeIndex === index ? 0 : -1,
    $selected: active,
    "aria-current": active || undefined,
    ...getItemProps({
      onClick: () => {
        onClick?.();
        close();
      },
    }),
  };
  return props.to === undefined ? (
    <ItemButton type="button" {...itemProps}>
      {props.children}
    </ItemButton>
  ) : (
    <ItemLink {...props} {...itemProps} />
  );
};

export default DropdownItem;
