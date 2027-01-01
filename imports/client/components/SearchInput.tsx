import { useRef } from "react";
import { useTranslation } from "react-i18next";
import styled from "styled-components";
import useFocusRefOnFindHotkey from "../hooks/useFocusRefOnFindHotkey";
import CloseButton from "../rigging/CloseButton";
import FormControl from "../rigging/FormControl";

const Container = styled.div`
  position: relative;
  flex: 1 1 auto;
  min-width: 0;
`;

const Input = styled(FormControl)`
  padding-right: 40px;
`;

const ClearButton = styled(CloseButton)`
  position: absolute;
  top: 8px;
  right: 8px;
`;

const SearchInput = ({
  value,
  onChange,
  placeholder,
  captureFind = false,
  "aria-label": ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  // Focus this instead of opening the browser's find bar
  captureFind?: boolean;
  // Not necessary if there's a FormLabel
  "aria-label"?: string;
}) => {
  const { t } = useTranslation();
  const ref = useRef<HTMLInputElement>(null);
  useFocusRefOnFindHotkey(ref, captureFind);

  const clearText = t("common.clearSearch", "Clear search");
  const clear = () => {
    onChange("");
    // The button is about to disappear, so don't lose the keyboard's place
    ref.current?.focus();
  };

  return (
    <Container>
      <Input
        type="text"
        ref={ref}
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.currentTarget.value)}
      />
      {value !== "" && (
        <ClearButton aria-label={clearText} title={clearText} onClick={clear} />
      )}
    </Container>
  );
};

export default SearchInput;
