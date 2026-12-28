import { Accounts } from "meteor/accounts-base";
import { Meteor } from "meteor/meteor";
import type { SubmitEvent } from "react";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { styled } from "styled-components";
import Button from "../rigging/Button";
import Stack from "../rigging/Stack";
import {
  AccountFormFrame,
  AccountFormSubmitState,
  useEmailField,
} from "./AccountFormHelpers";

const StyledModeSwitchLink = styled.div`
  margin-top: 20px;
  margin-bottom: 30px;
  text-align: center;
`;

const ForgotPasswordForm = () => {
  const location = useLocation();
  const { state } = location;
  const [submitState, setSubmitState] = useState(AccountFormSubmitState.IDLE);
  const [errorMessage, setErrorMessage] = useState<string | undefined>(
    undefined,
  );
  const [successMessage, setSuccessMessage] = useState<string | undefined>(
    undefined,
  );
  const disabled = submitState === AccountFormSubmitState.SUBMITTING;
  const { email, emailField } = useEmailField({
    disabled,
    initialValue: () => {
      return state?.email ?? "";
    },
  });
  const submitDisabled = disabled || email.length === 0;
  const onSubmitForm = useCallback(
    (e: SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      setSubmitState(AccountFormSubmitState.SUBMITTING);
      Accounts.forgotPassword({ email }, (error?: Error) => {
        if (error) {
          setSubmitState(AccountFormSubmitState.FAILED);
          setErrorMessage(
            error instanceof Meteor.Error ? error.reason : error.message,
          );
        } else {
          setSubmitState(AccountFormSubmitState.SUCCESS);
          setSuccessMessage("Password reset email sent.");
        }
      });
    },
    [email],
  );

  const { t } = useTranslation();

  return (
    <AccountFormFrame
      title={t("auth.resetPassword", "Reset your password")}
      state={submitState}
      onSubmitForm={onSubmitForm}
      errorMessage={errorMessage}
      successMessage={successMessage}
    >
      {emailField}
      <Stack>
        <Button
          size="lg"
          type="submit"
          variant={submitDisabled ? "secondary" : "primary"}
          disabled={submitDisabled}
        >
          {t("auth.emailResetLink", "Email Reset Link")}
        </Button>
      </Stack>
      <StyledModeSwitchLink>
        <p>
          {t("auth.ifYouKnowYourPassword", "If you know your password,")}{" "}
          <Link to="/login" state={{ email }}>
            {t("auth.signInHere", "sign in")}
          </Link>
          .
        </p>
      </StyledModeSwitchLink>
    </AccountFormFrame>
  );
};

export default ForgotPasswordForm;
