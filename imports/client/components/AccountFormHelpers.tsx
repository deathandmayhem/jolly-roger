import { Google } from "meteor/google-oauth";
import { OAuth } from "meteor/oauth";
import { useTracker } from "meteor/react-meteor-data";
import { ServiceConfiguration } from "meteor/service-configuration";
import type React from "react";
import type { ChangeEvent, SubmitEvent } from "react";
import { useCallback, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { styled } from "styled-components";
import Flags from "../../Flags";
import Alert from "../rigging/Alert";
import Button from "../rigging/Button";
import FormControl from "../rigging/FormControl";
import FormGroup from "../rigging/FormGroup";
import FormLabel from "../rigging/FormLabel";
import FormText from "../rigging/FormText";

export type GoogleSignInCredentials = {
  token: string;
  secret: string;
};

export enum AccountFormSubmitState {
  IDLE = "idle",
  SUBMITTING = "submitting",
  FAILED = "failed",
  SUCCESS = "success",
}

const StyledFormPage = styled.div`
  float: none;
  margin: auto;
  overflow: auto;
  margin-top: 20px;
  margin-bottom: 20px;
  border-radius: 10px;
  padding: 15px;
`;

const StyledTitle = styled.h3`
  margin-top: 0;
  margin-bottom: 10px;
  font-size: 18px;
  font-weight: 800;
  text-align: center;
`;

export const useEmailField = ({
  initialValue,
  disabled,
  explanation,
}: {
  initialValue?: string | (() => string);
  disabled: boolean;
  explanation?: string;
}) => {
  const [email, setEmail] = useState<string>(initialValue ?? "");
  const onEmailChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setEmail(e.target.value);
  }, []);
  const { t } = useTranslation();
  const controlId = useId();
  return {
    email,
    emailField: (
      <FormGroup controlId={controlId}>
        <FormLabel>{t("common.email", "Email")}</FormLabel>
        <FormControl
          type="email"
          value={email}
          placeholder={t("common.email", "Email")}
          autoCapitalize="none"
          autoCorrect="off"
          onChange={onEmailChange}
          disabled={disabled}
        />
        {explanation ? <FormText>{explanation}</FormText> : undefined}
      </FormGroup>
    ),
  };
};

export const usePasswordField = ({ disabled }: { disabled: boolean }) => {
  const [password, setPassword] = useState("");
  const onPasswordChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setPassword(e.target.value);
  }, []);
  const { t } = useTranslation();
  const controlId = useId();
  return {
    password,
    passwordField: (
      <FormGroup controlId={controlId}>
        <FormLabel>{t("auth.password", "Password")}</FormLabel>
        <FormControl
          type="password"
          value={password}
          placeholder={t("auth.password", "Password")}
          autoCapitalize="none"
          autoCorrect="off"
          onChange={onPasswordChange}
          disabled={disabled}
        />
      </FormGroup>
    ),
  };
};

const GoogleSignInButton = styled(Button)`
  background-image: url("/google-signin.svg");
  width: 175px;
  height: 40px;
`;

export const useGoogleSignInCredentialsField = ({
  disabled,
  onCredentialsSet,
}: {
  disabled: boolean;
  onCredentialsSet?: (credentials: { token: string; secret: string }) => void;
}) => {
  const config = useTracker(
    () => ServiceConfiguration.configurations.findOne({ service: "google" }),
    [],
  );
  const googleDisabled = useTracker(() => Flags.active("disable.google"), []);
  const [googleSignInCredentials, setGoogleSignInCredentials] = useState<
    GoogleSignInCredentials | undefined
  >(undefined);
  const [submitState, setSubmitState] = useState(AccountFormSubmitState.IDLE);
  const submitting = submitState === AccountFormSubmitState.SUBMITTING;

  const requestComplete = useCallback(
    (token?: string | Error) => {
      // An Error means Google isn't configured, in which case we don't show
      // the button; a missing secret means the user closed the popup
      if (typeof token !== "string") {
        setSubmitState(AccountFormSubmitState.IDLE);
        return;
      }
      const secret = OAuth._retrieveCredentialSecret(token);
      if (!secret) {
        setSubmitState(AccountFormSubmitState.IDLE);
        return;
      }
      setSubmitState(AccountFormSubmitState.IDLE);
      setGoogleSignInCredentials({
        token,
        secret,
      });
      onCredentialsSet?.({ token, secret });
    },
    [onCredentialsSet],
  );

  const onClick = useCallback(() => {
    setSubmitState(AccountFormSubmitState.SUBMITTING);
    Google.requestCredential(requestComplete);
  }, [requestComplete]);

  const googleSignInCredentialsField =
    !googleDisabled && googleSignInCredentials === undefined ? (
      <GoogleSignInButton
        variant="outline-secondary"
        onClick={onClick}
        disabled={disabled || submitting}
      />
    ) : undefined;

  return {
    googleAvailable: config !== undefined && !googleDisabled,
    googleSignInCredentials,
    googleSignInCredentialsField,
    googleSignInSubmitState: submitState,
  };
};

export const useDisplayNameField = ({ disabled }: { disabled: boolean }) => {
  const [displayName, setDisplayName] = useState("");
  const onDisplayNameChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      setDisplayName(e.target.value);
    },
    [],
  );
  const controlId = useId();
  return {
    displayName,
    displayNameField: (
      <FormGroup controlId={controlId}>
        <FormLabel>Full name</FormLabel>
        <FormControl
          type="text"
          placeholder="Ben Bitdiddle"
          autoCapitalize="none"
          autoCorrect="off"
          value={displayName}
          onChange={onDisplayNameChange}
          disabled={disabled}
        />
        <FormText>For use in chat</FormText>
      </FormGroup>
    ),
  };
};

export const usePhoneNumberField = ({ disabled }: { disabled: boolean }) => {
  const [phoneNumber, setPhoneNumber] = useState("");
  const onPhoneNumberChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      setPhoneNumber(e.target.value);
    },
    [],
  );
  const controlId = useId();
  return {
    phoneNumber,
    phoneNumberField: (
      <FormGroup controlId={controlId}>
        <FormLabel>Phone Number</FormLabel>
        <FormControl
          type="tel"
          placeholder="+16173244699"
          value={phoneNumber}
          onChange={onPhoneNumberChange}
          disabled={disabled}
        />
        <FormText>
          Optional, but helpful if HQ needs to reach you while you&apos;re on a
          runaround or at an event puzzle.
        </FormText>
      </FormGroup>
    ),
  };
};

export const AccountFormFrame = ({
  children,
  title,
  state,
  successMessage,
  errorMessage,
  infoMessage,
  onSubmitForm,
}: {
  children: React.ReactNode;
  title: string;
  state: AccountFormSubmitState;
  successMessage?: string;
  errorMessage?: string;
  infoMessage?: string;
  onSubmitForm: (e: SubmitEvent<HTMLFormElement>) => void;
}) => {
  return (
    <StyledFormPage>
      <StyledTitle>{title}</StyledTitle>
      <div>
        <form noValidate action="#" method="POST" onSubmit={onSubmitForm}>
          <fieldset>
            {state === AccountFormSubmitState.FAILED ? (
              <Alert variant="danger">{errorMessage}</Alert>
            ) : null}
            {infoMessage ? <Alert variant="info">{infoMessage}</Alert> : null}
            {state === AccountFormSubmitState.SUCCESS ? (
              <Alert variant="success">{successMessage}</Alert>
            ) : null}
            {children}
          </fieldset>
        </form>
      </div>
    </StyledFormPage>
  );
};
