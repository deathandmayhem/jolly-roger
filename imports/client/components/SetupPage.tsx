import { Google } from "meteor/google-oauth";
import { Meteor } from "meteor/meteor";
import { OAuth } from "meteor/oauth";
import { useTracker } from "meteor/react-meteor-data";
import { ServiceConfiguration } from "meteor/service-configuration";
import type React from "react";
import type { ReactNode } from "react";
import { useCallback, useEffect, useId, useMemo, useState } from "react";
import Alert from "react-bootstrap/Alert";
import Badge from "react-bootstrap/Badge";
import Button from "react-bootstrap/Button";
import type { FormControlProps } from "react-bootstrap/FormControl";
import FormControl from "react-bootstrap/FormControl";
import FormGroup from "react-bootstrap/FormGroup";
import FormLabel from "react-bootstrap/FormLabel";
import FormText from "react-bootstrap/FormText";
import { useTranslation } from "react-i18next";
import Creatable from "react-select/creatable";
import styled, { useTheme } from "styled-components";
import Flags from "../../Flags";
import isAdmin from "../../lib/isAdmin";
import DiscordCache from "../../lib/models/DiscordCache";
import type { FlagNames } from "../../lib/models/FeatureFlags";
import type { SavedDiscordObjectType } from "../../lib/models/Hunts";
import type { SettingType } from "../../lib/models/Settings";
import Settings from "../../lib/models/Settings";
import discordGuildsAll from "../../lib/publications/discordGuildsAll";
import settingsAll from "../../lib/publications/settingsAll";
import configureClearGdriveCreds from "../../methods/configureClearGdriveCreds";
import configureDiscordBot from "../../methods/configureDiscordBot";
import configureDiscordBotGuild from "../../methods/configureDiscordBotGuild";
import configureDiscordOAuthClient from "../../methods/configureDiscordOAuthClient";
import configureEmailBranding from "../../methods/configureEmailBranding";
import configureEnsureGoogleScript from "../../methods/configureEnsureGoogleScript";
import configureGdriveCreds from "../../methods/configureGdriveCreds";
import configureGdriveRoot from "../../methods/configureGdriveRoot";
import configureGdriveTemplates from "../../methods/configureGdriveTemplates";
import configureGoogleOAuthClient from "../../methods/configureGoogleOAuthClient";
import configureGoogleScriptUrl from "../../methods/configureGoogleScriptUrl";
import configureListS3Buckets from "../../methods/configureListS3Buckets";
import configureOrganizeGoogleDrive from "../../methods/configureOrganizeGoogleDrive";
import configureS3ImageBucket from "../../methods/configureS3ImageBucket";
import configureServerLanguage from "../../methods/configureServerLanguage";
import configureTeamName from "../../methods/configureTeamName";
import generateUploadToken from "../../methods/generateUploadToken";
import setFeatureFlag from "../../methods/setFeatureFlag";
import type { DiscordGuildType } from "../discord";
import { useBreadcrumb } from "../hooks/breadcrumb";
import { useMeteorUser } from "../hooks/useMeteorUser";
import useTypedSubscribe from "../hooks/useTypedSubscribe";
import lookupUrl from "../lookupUrl";
import ActionButtonRow from "./ActionButtonRow";

const PageContainer = styled.div`
  max-width: 800px;
`;

const Section = styled.section`
  margin-bottom: 24px;
`;

const SectionHeader = styled.h1`
  background-color: ${({ theme }) => theme.colors.setupPageHeaderBackground};
  font-size: 18px;
  border-bottom: 1px solid black;
  margin-bottom: 16px;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  min-height: 48px;

  /* Note: keep in sync with App's margin computation */
  margin-left: calc(-1 * max(env(safe-area-inset-left, 0px), 15px));
  margin-right: calc(-1 * max(env(safe-area-inset-right, 0px), 15px));
  padding-left: max(env(safe-area-inset-left, 0px), 15px);
  padding-right: 4px;
`;

const SectionHeaderLabel = styled.span`
  flex: 1 1 auto;
`;

const SectionHeaderButtons = styled.span`
  flex: 0 0 auto;

  button {
    margin-left: 8px;
  }
`;

const Subsection = styled.div`
  &:not(:first-child) {
    border-top: 1px solid #ccc;
    padding-top: 16px;
    margin-bottom: 16px;
  }
`;

const SubsectionHeader = styled.h2`
  font-size: 16px;
  font-weight: bold;
`;

enum SubmitState {
  IDLE = "idle",
  SUBMITTING = "submitting",
  SUCCESS = "success",
  ERROR = "error",
}

const googleCompletenessStrings = [
  "Unconfigured",
  "1/4 complete",
  "2/4 complete",
  "3/4 complete",
  "Configured",
];

type GoogleOAuthFormSubmitState =
  | {
      submitState:
        | SubmitState.IDLE
        | SubmitState.SUBMITTING
        | SubmitState.SUCCESS;
    }
  | {
      submitState: SubmitState.ERROR;
      submitError: string;
    };

const GoogleOAuthForm = ({
  isConfigured,
  initialClientId,
}: {
  isConfigured: boolean;
  initialClientId?: string;
}) => {
  const [state, setState] = useState<GoogleOAuthFormSubmitState>({
    submitState: SubmitState.IDLE,
  });
  const [clientId, setClientId] = useState(initialClientId ?? "");
  const [clientSecret, setClientSecret] = useState("");

  const dismissAlert = useCallback(() => {
    setState({
      submitState: SubmitState.IDLE,
    });
  }, []);

  const onSubmitOauthConfiguration = useCallback(
    (e: React.SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();

      const trimmedClientId = clientId.trim();
      const trimmedClientSecret = clientSecret.trim();

      if (trimmedClientId.length > 0 && trimmedClientSecret.length === 0) {
        setState({
          submitState: SubmitState.ERROR,
          submitError:
            "You appear to be clearing the secret but not the client ID.  Please provide a secret.",
        });
      } else {
        setState({
          submitState: SubmitState.SUBMITTING,
        });
        configureGoogleOAuthClient.call(
          {
            clientId: trimmedClientId !== "" ? trimmedClientId : undefined,
            secret:
              trimmedClientSecret !== "" ? trimmedClientSecret : undefined,
          },
          (err) => {
            if (err) {
              setState({
                submitState: SubmitState.ERROR,
                submitError: err.message,
              });
            } else {
              setState({
                submitState: SubmitState.SUCCESS,
              });
            }
          },
        );
      }
    },
    [clientId, clientSecret],
  );

  const onClientIdChange: NonNullable<FormControlProps["onChange"]> =
    useCallback((e) => {
      setClientId(e.currentTarget.value);
    }, []);

  const onClientSecretChange: NonNullable<FormControlProps["onChange"]> =
    useCallback((e) => {
      setClientSecret(e.currentTarget.value);
    }, []);

  const shouldDisableForm = state.submitState === SubmitState.SUBMITTING;
  const secretPlaceholder = isConfigured
    ? "<configured secret not revealed>"
    : "";

  const idPrefix = useId();

  const { t } = useTranslation();

  return (
    <form onSubmit={onSubmitOauthConfiguration}>
      {state.submitState === SubmitState.SUBMITTING ? (
        <Alert variant="info">{t("common.saving", "Saving")}...</Alert>
      ) : null}
      {state.submitState === SubmitState.ERROR ? (
        <Alert variant="success" dismissible onClose={dismissAlert}>
          {t("common.saveSuccess", "Saved changes.")}
        </Alert>
      ) : null}
      {state.submitState === SubmitState.ERROR ? (
        <Alert variant="danger" dismissible onClose={dismissAlert}>
          {t("common.saveFailed", "Saving failed")}: {state.submitError}
        </Alert>
      ) : null}
      <FormGroup className="mb-3" controlId={`${idPrefix}-client-id`}>
        <FormLabel>Client ID</FormLabel>
        <FormControl
          type="text"
          value={clientId}
          disabled={shouldDisableForm}
          onChange={onClientIdChange}
        />
      </FormGroup>
      <FormGroup className="mb-3" controlId={`${idPrefix}-client-secret`}>
        <FormLabel>Client secret</FormLabel>
        <FormControl
          type="text"
          value={clientSecret}
          disabled={shouldDisableForm}
          onChange={onClientSecretChange}
          placeholder={secretPlaceholder}
        />
      </FormGroup>
      <ActionButtonRow>
        <Button variant="primary" type="submit" disabled={shouldDisableForm}>
          {t("common.save", "Save")}
        </Button>
      </ActionButtonRow>
    </form>
  );
};

type GoogleAuthorizeDriveClientFormState =
  | {
      submitState:
        | SubmitState.IDLE
        | SubmitState.SUBMITTING
        | SubmitState.SUCCESS;
    }
  | {
      submitState: SubmitState.ERROR;
      error: Error;
    };

const GoogleAuthorizeDriveClientForm = () => {
  const [state, setState] = useState<GoogleAuthorizeDriveClientFormState>({
    submitState: SubmitState.IDLE,
  });

  const dismissAlert = useCallback(() => {
    setState({ submitState: SubmitState.IDLE });
  }, []);

  const requestComplete = useCallback((token?: string | Error) => {
    if (typeof token !== "string") {
      setState({
        submitState: SubmitState.ERROR,
        error: token ?? new Error("Google sign-in failed"),
      });
      return;
    }
    const secret = OAuth._retrieveCredentialSecret(token);
    if (!secret) {
      // The user closed the popup
      setState({ submitState: SubmitState.IDLE });
      return;
    }
    setState({ submitState: SubmitState.SUBMITTING });
    configureGdriveCreds.call({ key: token, secret }, (error) => {
      if (error) {
        setState({ submitState: SubmitState.ERROR, error });
      } else {
        setState({ submitState: SubmitState.SUCCESS });
      }
    });
  }, []);

  const showPopup = useCallback(() => {
    Google.requestCredential(
      {
        requestPermissions: [
          "email",
          "https://www.googleapis.com/auth/drive",
          "https://www.googleapis.com/auth/drive.activity.readonly",
          "https://www.googleapis.com/auth/script.projects",
          "https://www.googleapis.com/auth/script.deployments",
          "https://www.googleapis.com/auth/user.emails.read",
          "https://www.googleapis.com/auth/contacts.other.readonly",
        ],
        // configureGdriveCreds requires a refresh token, and Google only
        // issues one on the consent screen, which it skips once an account
        // has already granted these scopes
        requestOfflineToken: true,
        forceApprovalPrompt: true,
      },
      requestComplete,
    );
    return false;
  }, [requestComplete]);

  const { t } = useTranslation();

  return (
    <div>
      {state.submitState === SubmitState.SUBMITTING ? (
        <Alert variant="info">{t("common.saving", "Saving")}...</Alert>
      ) : null}
      {state.submitState === SubmitState.SUCCESS ? (
        <Alert variant="success" onClose={dismissAlert}>
          {t("common.saveSuccess", "Saved changes.")}
        </Alert>
      ) : null}
      {state.submitState === SubmitState.ERROR ? (
        <Alert variant="danger" dismissible onClose={dismissAlert}>
          {t("common.saveFailed", "Saving failed")}: {state.error.message}
        </Alert>
      ) : null}
      <Button variant="primary" onClick={showPopup}>
        Link a Google account
      </Button>
      for Google Drive management. (This will replace any previously configured
      account)
    </div>
  );
};

type GoogleDriveRootFormState =
  | {
      submitState:
        | SubmitState.IDLE
        | SubmitState.SUBMITTING
        | SubmitState.SUCCESS;
    }
  | {
      submitState: SubmitState.ERROR;
      error: Error;
    };

const GoogleDriveRootForm = ({ initialRootId }: { initialRootId?: string }) => {
  const [state, setState] = useState<GoogleDriveRootFormState>({
    submitState: SubmitState.IDLE,
  });
  const [rootId, setRootId] = useState(initialRootId ?? "");

  const dismissAlert = useCallback(() => {
    setState({ submitState: SubmitState.IDLE });
  }, []);

  const onRootIdChange: NonNullable<FormControlProps["onChange"]> = useCallback(
    (e) => {
      setRootId(e.currentTarget.value);
    },
    [],
  );

  const saveRootId = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
      const rootString = rootId.trim();
      const root = rootString.length > 0 ? rootString : undefined;
      setState({ submitState: SubmitState.SUBMITTING });
      configureGdriveRoot.call({ root }, (error) => {
        if (error) {
          setState({ submitState: SubmitState.ERROR, error });
        } else {
          setState({ submitState: SubmitState.SUCCESS });
        }
      });
    },
    [rootId],
  );

  const reorganizeGoogleDrive = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
      setState({ submitState: SubmitState.SUBMITTING });
      configureOrganizeGoogleDrive.call((error) => {
        if (error) {
          setState({ submitState: SubmitState.ERROR, error });
        } else {
          setState({ submitState: SubmitState.SUCCESS });
        }
      });
    },
    [],
  );

  const idPrefix = useId();

  const { t } = useTranslation();

  const shouldDisableForm = state.submitState === SubmitState.SUBMITTING;
  return (
    <div>
      {state.submitState === SubmitState.SUBMITTING ? (
        <Alert variant="info">{t("common.saving", "Saving")}...</Alert>
      ) : null}
      {state.submitState === SubmitState.SUCCESS ? (
        <Alert variant="success" dismissible onClose={dismissAlert}>
          {t("common.saveSuccess", "Saved changes.")}
        </Alert>
      ) : null}
      {state.submitState === SubmitState.ERROR ? (
        <Alert variant="danger" dismissible onClose={dismissAlert}>
          {t("common.saveFailed", "Saving failed")}: {state.error.message}
        </Alert>
      ) : null}
      <FormGroup className="mb-3" controlId={`${idPrefix}-google-drive-root`}>
        <FormLabel>Google Drive root folder ID</FormLabel>
        <FormControl
          type="text"
          value={rootId}
          disabled={shouldDisableForm}
          onChange={onRootIdChange}
        />
      </FormGroup>
      <ActionButtonRow>
        <Button
          variant="primary"
          onClick={saveRootId}
          disabled={shouldDisableForm}
        >
          {t("common.save", "Save")}
        </Button>
      </ActionButtonRow>
      <FormGroup
        className="mb-3"
        controlId={`${idPrefix}-google-drive-reorganize`}
      >
        <FormLabel>
          Changing this setting does not automatically reorganize any existing
          files or folders under the new root folder, but if you want to do
          that, you can click the button below.
        </FormLabel>
        <div>
          <Button
            variant="secondary"
            onClick={reorganizeGoogleDrive}
            disabled={shouldDisableForm}
          >
            Reorganize Google Drive
          </Button>
        </div>
      </FormGroup>
    </div>
  );
};

type GoogleDriveTemplateFormState =
  | {
      submitState:
        | SubmitState.IDLE
        | SubmitState.SUBMITTING
        | SubmitState.SUCCESS;
    }
  | {
      submitState: SubmitState.ERROR;
      error: Error;
    };

const GoogleDriveTemplateForm = ({
  initialDocTemplate,
  initialSpreadsheetTemplate,
}: {
  initialDocTemplate?: string;
  initialSpreadsheetTemplate?: string;
}) => {
  const [state, setState] = useState<GoogleDriveTemplateFormState>({
    submitState: SubmitState.IDLE,
  });
  const [docTemplate, setDocTemplate] = useState(initialDocTemplate ?? "");
  const [spreadsheetTemplate, setSpreadsheetTemplate] = useState(
    initialSpreadsheetTemplate ?? "",
  );

  const dismissAlert = useCallback(() => {
    setState({ submitState: SubmitState.IDLE });
  }, []);

  const onSpreadsheetTemplateChange: NonNullable<FormControlProps["onChange"]> =
    useCallback((e) => {
      setSpreadsheetTemplate(e.currentTarget.value);
    }, []);

  const onDocTemplateChange: NonNullable<FormControlProps["onChange"]> =
    useCallback((e) => {
      setDocTemplate(e.currentTarget.value);
    }, []);

  const saveTemplates = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
      const ssTemplate = spreadsheetTemplate.trim();
      const ssId = ssTemplate.length > 0 ? ssTemplate : undefined;
      const docTemplateString = docTemplate.trim();
      const docId =
        docTemplateString.length > 0 ? docTemplateString : undefined;
      setState({
        submitState: SubmitState.SUBMITTING,
      });
      configureGdriveTemplates.call(
        {
          spreadsheetTemplate: ssId,
          documentTemplate: docId,
        },
        (error) => {
          if (error) {
            setState({ submitState: SubmitState.ERROR, error });
          } else {
            setState({ submitState: SubmitState.SUCCESS });
          }
        },
      );
    },
    [spreadsheetTemplate, docTemplate],
  );

  const idPrefix = useId();

  const { t } = useTranslation();

  const shouldDisableForm = state.submitState === SubmitState.SUBMITTING;
  return (
    <div>
      {state.submitState === SubmitState.SUBMITTING ? (
        <Alert variant="info">{t("common.saving", "Saving")}...</Alert>
      ) : null}
      {state.submitState === SubmitState.SUCCESS ? (
        <Alert variant="success" dismissible onClose={dismissAlert}>
          {t("common.saveSuccess", "Saved changes.")}
        </Alert>
      ) : null}
      {state.submitState === SubmitState.ERROR ? (
        <Alert variant="danger" dismissible onClose={dismissAlert}>
          {t("common.saveFailed", "Saving failed")}: {state.error.message}
        </Alert>
      ) : null}
      <FormGroup
        className="mb-3"
        controlId={`${idPrefix}-gdrive-sheet-template`}
      >
        <FormLabel>Spreadsheet template doc id</FormLabel>
        <FormControl
          type="text"
          value={spreadsheetTemplate}
          disabled={shouldDisableForm}
          onChange={onSpreadsheetTemplateChange}
        />
      </FormGroup>
      <FormGroup className="mb-3" controlId={`${idPrefix}-gdrive-doc-template`}>
        <FormLabel>Document template doc id</FormLabel>
        <FormControl
          type="text"
          value={docTemplate}
          disabled={shouldDisableForm}
          onChange={onDocTemplateChange}
        />
      </FormGroup>
      <ActionButtonRow>
        <Button
          variant="primary"
          onClick={saveTemplates}
          disabled={shouldDisableForm}
        >
          {t("common.save", "Save")}
        </Button>
      </ActionButtonRow>
    </div>
  );
};

type GoogleScriptFormState =
  | {
      submitState:
        | SubmitState.IDLE
        | SubmitState.SUBMITTING
        | SubmitState.SUCCESS;
    }
  | {
      submitState: SubmitState.ERROR;
      error: Error;
    };

const GoogleScriptForm = ({
  app,
}: {
  app: (SettingType & { name: "google.script" })["value"] | undefined;
}) => {
  const [state, setState] = useState<GoogleScriptFormState>({
    submitState: SubmitState.IDLE,
  });

  const dismissAlert = useCallback(() => {
    setState({ submitState: SubmitState.IDLE });
  }, []);

  const ensureScript = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setState({ submitState: SubmitState.SUBMITTING });
    configureEnsureGoogleScript.call((error) => {
      if (error) {
        setState({ submitState: SubmitState.ERROR, error });
      } else {
        setState({ submitState: SubmitState.SUCCESS });
      }
    });
  }, []);

  const [endpointUrl, setEndpointUrl] = useState(app?.endpointUrl ?? "");
  const onEndpointUrlChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setEndpointUrl(e.currentTarget.value);
    },
    [],
  );

  const saveEndpointUrl = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();

      setState({ submitState: SubmitState.SUBMITTING });
      configureGoogleScriptUrl.call(
        { url: endpointUrl !== "" ? endpointUrl : undefined },
        (error) => {
          if (error) {
            setState({ submitState: SubmitState.ERROR, error });
          } else {
            setState({ submitState: SubmitState.SUCCESS });
          }
        },
      );
    },
    [endpointUrl],
  );

  const idPrefix = useId();

  const { t } = useTranslation();

  const shouldDisable = state.submitState === SubmitState.SUBMITTING;
  return (
    <>
      {state.submitState === SubmitState.SUBMITTING ? (
        <Alert variant="info">{t("common.saving", "Saving")}...</Alert>
      ) : null}
      {state.submitState === SubmitState.SUCCESS ? (
        <Alert variant="success" dismissible onClose={dismissAlert}>
          {t("common.saveSuccess", "Saved changes.")}
        </Alert>
      ) : null}
      {state.submitState === SubmitState.ERROR ? (
        <Alert variant="danger" dismissible onClose={dismissAlert}>
          {t("common.saveFailed", "Saving failed")}: {state.error.message}
        </Alert>
      ) : null}
      <p>
        Jolly Roger uses Google Apps Script to access APIs which are otherwise
        not accessible through Google&apos;s public APIs, such as inserting
        images into a Google Spreadsheet.
      </p>
      <p>
        We need to offer users a way to insert images, because the insert image
        dialog within Google Spreadsheets prevents itself from working within an
        iframe.
      </p>
      <p>
        We&apos;ve automated this process as much as we can, but there are some
        operations which aren&apos;t exposed via Google&apos;s APIs, so
        we&apos;ll need your help.
      </p>
      <p>First, you need to enable API access to Google Apps Script:</p>
      <ol>
        <li>
          Open the{" "}
          <a
            href="https://console.developers.google.com/apis/api/script.googleapis.com/overview"
            target="_blank"
            rel="noopener noreferrer"
          >
            Google Cloud console
          </a>{" "}
          and click &quot;Enable&quot; near the top of the page.
        </li>
        <li>
          Go to the{" "}
          <a
            href="https://script.google.com/home/usersettings"
            target="_blank"
            rel="noopener noreferrer"
          >
            Google Apps Script settings
          </a>{" "}
          and turn on the Google Apps Script API.
        </li>
      </ol>
      <p>
        Once both of those are done, we can create the project in Google Apps
        Script (or update the source code, if it is out of date):
      </p>
      <p>
        <Button
          variant="primary"
          onClick={ensureScript}
          disabled={shouldDisable}
        >
          {app?.scriptId ? "Update" : "Create"} Google Apps Script project
        </Button>
      </p>
      {app?.scriptId && (
        <>
          <p>Finally, you need to create a deployment of the project:</p>
          <ol>
            <li>
              Open the{" "}
              <a
                href={`https://script.google.com/home/projects/${app.scriptId}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                project
              </a>
            </li>
            <li>
              Click on the &quot;Deploy&quot; button in the top-right. Choose
              &quot;New deployment&quot;
            </li>
            <li>
              Next to &quot;Select type&quot;, click the gear icon and choose
              &quot;Web app&quot;
            </li>
            <li>
              Make sure &quot;Execute as&quot; is set to &quot;me&quot; and
              &quot;Who has access&quot; is set to &quot;Anyone&quot; (this
              should be the default). The Description can be left blank.
            </li>
            <li>
              Click the &quot;Deploy&quot; button. You&apos;ll be prompted to
              authorize the app to access your Google Spreadsheets.
            </li>
            <li>
              Once the deployment is finished, copy the URL under &quot;Web
              app&quot;, paste it below, and click the Save button:
            </li>
          </ol>
          <FormGroup
            className="mb-3"
            controlId={`${idPrefix}-google-script-url`}
          >
            <FormLabel>Google Apps Script Web app URL</FormLabel>
            <FormControl
              type="text"
              value={endpointUrl}
              onChange={onEndpointUrlChange}
              disabled={shouldDisable}
            />
          </FormGroup>
          <ActionButtonRow>
            <Button
              variant="primary"
              onClick={saveEndpointUrl}
              disabled={shouldDisable}
            >
              {t("common.save", "Save")}
            </Button>
          </ActionButtonRow>
        </>
      )}
    </>
  );
};

const FeatureToggle = ({
  enabled,
  onToggleEnabled,
}: {
  enabled: boolean;
  onToggleEnabled: React.MouseEventHandler<HTMLElement>;
}) => {
  const firstButtonLabel = enabled ? "Enabled" : "Enable";
  const secondButtonLabel = enabled ? "Disable" : "Disabled";
  const firstButtonVariant = enabled ? "secondary-outline" : "secondary";
  const secondButtonVariant = enabled ? "secondary" : "secondary-outline";
  return (
    <>
      <Button
        variant={firstButtonVariant}
        disabled={enabled}
        onClick={onToggleEnabled}
      >
        {firstButtonLabel}
      </Button>
      <Button
        variant={secondButtonVariant}
        disabled={!enabled}
        onClick={onToggleEnabled}
      >
        {secondButtonLabel}
      </Button>
    </>
  );
};

const LanguageSection = () => {
  const { t } = useTranslation();

  const initialLanguage = useTracker(() => {
    const languageSetting = Settings.findOne({ name: "language" });
    return languageSetting?.value.language ?? "en";
  }, []);
  const [language, setLanguage] = useState(initialLanguage);
  const [submitState, setSubmitState] = useState(SubmitState.IDLE);
  const [submitError, setSubmitError] = useState("");
  const dismissAlert = useCallback(() => {
    setSubmitState(SubmitState.IDLE);
  }, []);

  const onLanguageChange: NonNullable<FormControlProps["onChange"]> =
    useCallback((e) => {
      const newValue = e.currentTarget.value;
      setLanguage(newValue);
    }, []);

  const shouldDisableForm = submitState === SubmitState.SUBMITTING;

  const onSaveLanguage = useCallback(
    (e: React.SyntheticEvent) => {
      e.preventDefault();

      setSubmitState(SubmitState.SUBMITTING);
      configureServerLanguage.call({ language }, (err) => {
        if (err) {
          setSubmitError(err.message);
          setSubmitState(SubmitState.ERROR);
        } else {
          setSubmitState(SubmitState.SUCCESS);
        }
      });
    },
    [language],
  );

  const idPrefix = useId();

  const formOptions = [
    {
      id: "en",
      name: "English",
    },
    {
      id: "zh",
      name: "中文",
    },
  ];
  return (
    <Section id="language">
      <SectionHeader>
        <SectionHeaderLabel>
          {t("serverSetup.language", "Language")}
        </SectionHeaderLabel>
      </SectionHeader>
      {submitState === SubmitState.SUCCESS ? (
        <Alert variant="success" dismissible onClose={dismissAlert}>
          {t("common.saveSuccess", "Saved changes.")}
        </Alert>
      ) : null}
      {submitState === SubmitState.ERROR ? (
        <Alert variant="danger" dismissible onClose={dismissAlert}>
          {`${t("common.saveFailed", "Saving failed")}: ${submitError}`}
        </Alert>
      ) : null}
      <form onSubmit={onSaveLanguage}>
        <FormGroup className="mb-3" controlId={`${idPrefix}-language`}>
          <FormLabel>
            {t(
              "serverSetup.languageHelp",
              "While clientside text uses i18n as chosen by the user, this is the language that serverside-generated text (e.g. system messages sent by jolly-roger in chat) will be rendered in.",
            )}
          </FormLabel>
          <FormControl
            as="select"
            type="text"
            value={language}
            onChange={onLanguageChange}
          >
            {formOptions.map(({ id, name }) => {
              return (
                <option key={id} value={id}>
                  {name}
                </option>
              );
            })}
          </FormControl>
        </FormGroup>
        <ActionButtonRow>
          <Button
            variant="primary"
            type="submit"
            onClick={onSaveLanguage}
            disabled={shouldDisableForm}
          >
            {t("common.save", "Save")}
          </Button>
        </ActionButtonRow>
      </form>
    </Section>
  );
};

const GoogleIntegrationSection = () => {
  const enabled = useTracker(() => !Flags.active("disable.google"), []);
  const oauthSettings = useTracker(() => {
    return ServiceConfiguration.configurations.findOne({
      service: "google",
    }) as unknown as undefined | { clientId: string };
  }, []);
  const {
    gdriveCredential,
    root,
    docTemplate,
    spreadsheetTemplate,
    googleScriptApp,
  } = useTracker(() => {
    const rootSetting = Settings.findOne({ name: "gdrive.root" });
    const docTemplateSetting = Settings.findOne({
      name: "gdrive.template.document",
    });
    const spreadsheetTemplateSetting = Settings.findOne({
      name: "gdrive.template.spreadsheet",
    });
    const gdriveSetting = Settings.findOne({ name: "gdrive.credential" });
    const googleScriptAppSetting = Settings.findOne({ name: "google.script" });
    return {
      gdriveCredential: gdriveSetting,
      root: rootSetting?.value.id,
      docTemplate: docTemplateSetting?.value.id,
      spreadsheetTemplate: spreadsheetTemplateSetting?.value.id,
      googleScriptApp: googleScriptAppSetting?.value,
    };
  }, []);

  const onToggleEnabled = useCallback(() => {
    const newValue = !enabled;
    const ffValue = newValue ? "off" : ("on" as const);
    setFeatureFlag.call({ name: "disable.google", type: ffValue });
  }, [enabled]);

  const disconnectGdrive = useCallback(() => {
    configureClearGdriveCreds.call();
  }, []);

  const clientId = oauthSettings?.clientId ?? "";

  let stepsDone = 0;
  if (oauthSettings) {
    stepsDone += 1;
  }
  if (gdriveCredential) {
    stepsDone += 1;
  }
  if (spreadsheetTemplate) {
    stepsDone += 1;
  }
  if (googleScriptApp?.endpointUrl) {
    stepsDone += 1;
  }

  const comp = googleCompletenessStrings[stepsDone];
  const compBadgeVariant = stepsDone === 4 ? "success" : "warning";
  const oauthBadgeLabel = oauthSettings ? "configured" : "unconfigured";
  const oauthBadgeVariant = oauthSettings ? "success" : "warning";
  const driveBadgeLabel = gdriveCredential ? "configured" : "unconfigured";
  const driveBadgeVariant = gdriveCredential ? "success" : "warning";
  const maybeDriveUserEmail = gdriveCredential?.value?.email;
  const rootBadgeLabel = root ? "configured" : "unconfigured";
  const rootBadgeVariant = root ? "success" : "info";
  const templateBadgeLabel = spreadsheetTemplate
    ? "configured"
    : "unconfigured";
  const templateBadgeVariant = spreadsheetTemplate ? "success" : "warning";
  const googleScriptBadgeLabel = googleScriptApp?.endpointUrl
    ? "configured"
    : "unconfigured";
  const googleScriptBadgeVariant = googleScriptApp?.endpointUrl
    ? "success"
    : "warning";

  return (
    <Section id="google">
      <SectionHeader>
        <SectionHeaderLabel>Google integration</SectionHeaderLabel>
        <Badge bg={compBadgeVariant}>{comp}</Badge>
        <SectionHeaderButtons>
          <FeatureToggle enabled={enabled} onToggleEnabled={onToggleEnabled} />
        </SectionHeaderButtons>
      </SectionHeader>
      <p>
        There are four pieces to Jolly Roger&apos;s Google integration
        capabilities:
      </p>
      <ol>
        <li>
          The OAuth client, which allows Jolly Roger to have users link their
          Google account to their Jolly Roger account.
        </li>
        <li>
          Google Drive automation, which automatically creates and shares
          spreadsheets and documents with users when they try to load that
          puzzle page in Jolly Roger.
        </li>
        <li>
          Template documents, which allow customizing the spreadsheet or doc to
          be used as a template when new puzzles are created. This is
          particularly useful for making all cells use a monospace font by
          default.
        </li>
        <li>
          A Google Apps Script, which allows Jolly Roger to access functionality
          that&apos;s not exposed in the public APIs, such as uploading images
          into a Google Spreadsheet.
        </li>
      </ol>

      <Subsection>
        <SubsectionHeader>
          <span>OAuth client</span>{" "}
          <Badge bg={oauthBadgeVariant}>{oauthBadgeLabel}</Badge>
        </SubsectionHeader>
        <p>
          Integrating with Google requires registering an app ID which
          identifies your Jolly Roger instance, and obtaining an app secret
          which proves to Google that you are the operator of this app.
        </p>
        <ul>
          <li>
            Follow{" "}
            <a
              href="https://support.google.com/googleapi/answer/6158849"
              target="_blank"
              rel="noopener noreferrer"
            >
              Google&apos;s instructions
            </a>{" "}
            on how to create an app and register an OAuth 2.0 client. You can
            ignore the bit about &quot;Service accounts, web applications, and
            installed applications&quot;.
          </li>
          <li>
            Set <strong>Authorized JavaScript origins</strong> to{" "}
            <span>{Meteor.absoluteUrl("")}</span>
          </li>
          <li>
            Set <strong>Authorized redirect URI</strong> to{" "}
            <span>{Meteor.absoluteUrl("/_oauth/google")}</span>
          </li>
        </ul>
        <p>
          Then, copy the client ID and secret into the fields here and click the
          Save button.
        </p>
        <p>
          You will also need to enable the following APIs by clicking
          &quot;Enable&quot; near the top of the page:
          <ul>
            <li>
              <a
                href="https://console.developers.google.com/apis/api/drive.googleapis.com/overview"
                target="_blank"
                rel="noopener noreferrer"
              >
                Google Drive API
              </a>
            </li>
            <li>
              <a
                href="https://console.developers.google.com/apis/api/driveactivity.googleapis.com/overview"
                target="_blank"
                rel="noopener noreferrer"
              >
                Drive Activity
              </a>
            </li>
            <li>
              <a
                href="https://console.developers.google.com/apis/api/sheets.googleapis.com/overview"
                target="_blank"
                rel="noopener noreferrer"
              >
                Google Sheets API
              </a>
            </li>
          </ul>
        </p>
        <GoogleOAuthForm
          initialClientId={clientId}
          isConfigured={!!oauthSettings}
        />
      </Subsection>

      <Subsection>
        <SubsectionHeader>
          <span>Drive user</span>{" "}
          <Badge bg={driveBadgeVariant}>{driveBadgeLabel}</Badge>
        </SubsectionHeader>
        <p>
          Jolly Roger automates the creation of Google spreadsheets and
          documents for each puzzle, as well as sharing them with any viewer who
          has linked their Google account to their profile. To do so, Jolly
          Roger needs to be authenticated as some Google Drive user which will
          create and own each spreadsheet and document. In production, Death and
          Mayhem use a separate Google account not associated with any
          particular hunter for this purpose, and we recommend this setup.
        </p>
        {maybeDriveUserEmail && (
          <p>
            Currently connected as <strong>{maybeDriveUserEmail}</strong>.{" "}
            <Button onClick={disconnectGdrive}>Disconnect</Button>
          </p>
        )}
        <GoogleAuthorizeDriveClientForm />
      </Subsection>

      <Subsection>
        <SubsectionHeader>
          <span>(Optional) Root folder</span>{" "}
          <Badge bg={rootBadgeVariant}>{rootBadgeLabel}</Badge>
        </SubsectionHeader>
        <p>
          Jolly Roger creates a new folder in Google Drive for every hunt. By
          default, it will create this folder in the root of the Drive, but for
          organization purposes you can choose to put everything in a folder of
          your choosing.
        </p>
        <ul>
          <li>
            If you wish to use a root folder, enter the folder ID (the part of a
            docs/sheets link after
            &quot;https://drive.google.com/drive/folders/&quot;) for the
            appropriate folder below and press Save.
          </li>
          <li>
            To use the default root folder, replace the folder ID with an empty
            string and press Save.
          </li>
          <li>
            The root folder must be accessible by the Drive user connected
            above.
          </li>
        </ul>
        <GoogleDriveRootForm initialRootId={root} />
      </Subsection>

      <Subsection>
        <SubsectionHeader>
          <span>Document templates</span>{" "}
          <Badge bg={templateBadgeVariant}>{templateBadgeLabel}</Badge>
        </SubsectionHeader>
        <p>
          Jolly Roger can create new documents for each puzzle it&apos; made
          aware of, but teams often would prefer that it make a new copy of some
          template document or spreadsheet. For instance, you might use this to
          set the default typeface to be a monospace font, or to embed your
          team&apos;s set of Sheets macros, or whatever other script you may
          wish to integrate.
        </p>
        <ul>
          <li>
            If you wish to use templates, enter the document id (the part of a
            docs/sheets link after
            &quot;https://docs.google.com/document/d/&quot; and before
            &quot;/edit&quot;) for the appropriate template below and press
            Save.
          </li>
          <li>
            To disable templates, replace the template ID with an empty string
            and press Save.
          </li>
          <li>
            Template documents must be accessible by the Drive user connected
            above.
          </li>
        </ul>
        <GoogleDriveTemplateForm
          initialSpreadsheetTemplate={spreadsheetTemplate}
          initialDocTemplate={docTemplate}
        />
      </Subsection>

      <Subsection>
        <SubsectionHeader>
          <span>Google Apps Script</span>{" "}
          <Badge bg={googleScriptBadgeVariant}>{googleScriptBadgeLabel}</Badge>
        </SubsectionHeader>
        <GoogleScriptForm app={googleScriptApp} />
      </Subsection>
    </Section>
  );
};

const S3ImageBucketForm = ({
  initialConfig,
}: {
  initialConfig?: SettingType & { name: "s3.image_bucket" };
}) => {
  const defaultValue = initialConfig?.value.bucketName;

  const [loading, setLoading] = useState(true);
  const [buckets, setBuckets] = useState<string[]>([]);

  const loadBuckets = useCallback(async () => {
    setLoading(true);
    const response = await configureListS3Buckets.callPromise();
    setBuckets(response);
    setLoading(false);
  }, []);
  useEffect(() => {
    void loadBuckets();
  }, [loadBuckets]);

  const options = useMemo(
    () =>
      buckets.map((b) => {
        return { value: b, label: b };
      }),
    [buckets],
  );

  const formatCreateLabel = useCallback(
    (value: string) => `Other: ${value}`,
    [],
  );

  const [selectedBucket, setSelectedBucket] = useState<string | undefined>(
    undefined,
  );

  const [submitState, setSubmitState] = useState(SubmitState.IDLE);
  const [submitError, setSubmitError] = useState("");

  const dismissAlert = useCallback(() => {
    setSubmitState(SubmitState.IDLE);
  }, []);

  const shouldDisableForm = submitState === SubmitState.SUBMITTING;

  const saveConfig = useCallback(
    (e: React.SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      setSubmitState(SubmitState.SUBMITTING);
      configureS3ImageBucket.call({ bucketName: selectedBucket }, (err) => {
        if (err) {
          setSubmitState(SubmitState.ERROR);
          setSubmitError(err.message);
        } else {
          setSubmitState(SubmitState.SUCCESS);
        }
      });
    },
    [selectedBucket],
  );

  const theme = useTheme();

  const { t } = useTranslation();

  return (
    <form onSubmit={saveConfig}>
      {submitState === SubmitState.SUBMITTING ? (
        <Alert variant="info">{t("common.saving", "Saving")}...</Alert>
      ) : null}
      {submitState === SubmitState.SUCCESS ? (
        <Alert variant="success" dismissible onClose={dismissAlert}>
          {t("common.saveSuccess", "Saved changes.")}
        </Alert>
      ) : null}
      {submitState === SubmitState.ERROR ? (
        <Alert variant="danger" dismissible onClose={dismissAlert}>
          {`${t("common.saveFailed", "Saving failed")}: ${submitError}`}
        </Alert>
      ) : null}
      <FormGroup className="mb-3">
        <FormLabel htmlFor="jr-setup-edit-s3-image-bucket">S3 bucket</FormLabel>
        <Creatable
          isDisabled={shouldDisableForm}
          isClearable
          isLoading={loading}
          options={options}
          formatCreateLabel={formatCreateLabel}
          defaultValue={
            defaultValue ? { value: defaultValue, label: defaultValue } : null
          }
          theme={theme.reactSelectTheme}
          onChange={(v) => setSelectedBucket(v?.value ?? undefined)}
        />
      </FormGroup>
      <ActionButtonRow>
        <Button type="submit" variant="primary" disabled={shouldDisableForm}>
          {t("common.save", "Save")}
        </Button>
      </ActionButtonRow>
    </form>
  );
};

const AWSIntegrationSection = () => {
  const imageBucketSettings = useTracker(
    () => Settings.findOne({ name: "s3.image_bucket" }),
    [],
  );

  const configured = !!imageBucketSettings?.value.bucketName;
  const badgeVariant = configured ? "success" : "warning";

  return (
    <Section id="aws">
      <SectionHeader>
        <SectionHeaderLabel>AWS configuration</SectionHeaderLabel>
        <Badge bg={badgeVariant}>
          {configured ? "Configured" : "Unconfigured"}
        </Badge>
      </SectionHeader>
      <p>
        Jolly Roger can optionally use AWS S3 to store images that are inserted
        by users into Google Spreadsheets. While it&apos;s possible for our
        Google Apps Script integration to upload images directly into Google
        Spreadsheets, these images are limited to 1 million pixels in size,
        which just isn&apos;t that many pixels.
      </p>
      <p>
        To use this feature, you&apos;ll need to create an S3 bucket and an IAM
        user with permission to upload to that bucket. That bucket must have an
        S3 bucket policy which allows public reads (i.e. reads from principal{" "}
        <code>&quot;*&quot;</code>). We attempt to find usable buckets
        automatically, but you can also provide the bucket name manually.
      </p>
      <p>
        Note that AWS credentials must be provided in the environment, either
        via{" "}
        <a href="https://docs.aws.amazon.com/sdkref/latest/guide/environment-variables.html">
          environment variables
        </a>{" "}
        or via the IAM role of the EC2 instance running Jolly Roger.
      </p>

      <S3ImageBucketForm initialConfig={imageBucketSettings} />
    </Section>
  );
};

const EmailConfigForm = ({
  initialConfig,
}: {
  initialConfig?: SettingType & { name: "email.branding" };
}) => {
  const [from, setFrom] = useState(initialConfig?.value.from ?? "");
  const [enrollAccountSubject, setEnrollAccountSubject] = useState(
    initialConfig?.value.enrollAccountMessageSubjectTemplate ?? "",
  );
  const [enrollAccountMessage, setEnrollAccountMessage] = useState(
    initialConfig?.value.enrollAccountMessageTemplate ?? "",
  );
  const [existingJoinSubject, setExistingJoinSubject] = useState(
    initialConfig?.value.existingJoinMessageSubjectTemplate ?? "",
  );
  const [existingJoinMessage, setExistingJoinMessage] = useState(
    initialConfig?.value.existingJoinMessageTemplate ?? "",
  );
  const [submitState, setSubmitState] = useState(SubmitState.IDLE);
  const [submitError, setSubmitError] = useState("");

  const dismissAlert = useCallback(() => {
    setSubmitState(SubmitState.IDLE);
  }, []);

  const onFromChange: NonNullable<FormControlProps["onChange"]> = useCallback(
    (e) => {
      setFrom(e.currentTarget.value);
    },
    [],
  );

  const onEnrollSubjectChange: NonNullable<FormControlProps["onChange"]> =
    useCallback((e) => {
      setEnrollAccountSubject(e.currentTarget.value);
    }, []);

  const onEnrollMessageChange: NonNullable<FormControlProps["onChange"]> =
    useCallback((e) => {
      setEnrollAccountMessage(e.currentTarget.value);
    }, []);

  const onJoinSubjectChange: NonNullable<FormControlProps["onChange"]> =
    useCallback((e) => {
      setExistingJoinSubject(e.currentTarget.value);
    }, []);

  const onJoinMessageChange: NonNullable<FormControlProps["onChange"]> =
    useCallback((e) => {
      setExistingJoinMessage(e.currentTarget.value);
    }, []);

  const saveConfig = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
      const trimmedFrom = from.trim();
      const trimmedEnrollAccountMessageSubject = enrollAccountSubject.trim();
      const trimmedEnrollAccountMessage = enrollAccountMessage.trim();
      const trimmedExistingJoinMessageSubject = existingJoinSubject.trim();
      const trimmedExistingJoinMessage = existingJoinMessage.trim();
      setSubmitState(SubmitState.SUBMITTING);
      configureEmailBranding.call(
        {
          from: trimmedFrom !== "" ? trimmedFrom : undefined,
          enrollSubject:
            trimmedEnrollAccountMessageSubject !== ""
              ? trimmedEnrollAccountMessageSubject
              : undefined,
          enrollMessage:
            trimmedEnrollAccountMessage !== ""
              ? trimmedEnrollAccountMessage
              : undefined,
          joinSubject:
            trimmedExistingJoinMessageSubject !== ""
              ? trimmedExistingJoinMessageSubject
              : undefined,
          joinMessage:
            trimmedExistingJoinMessage !== ""
              ? trimmedExistingJoinMessage
              : undefined,
        },
        (error) => {
          if (error) {
            setSubmitError(error.message);
            setSubmitState(SubmitState.ERROR);
          } else {
            setSubmitState(SubmitState.SUCCESS);
          }
        },
      );
    },
    [
      from,
      enrollAccountSubject,
      enrollAccountMessage,
      existingJoinSubject,
      existingJoinMessage,
    ],
  );

  const idPrefix = useId();

  const shouldDisableForm = submitState === SubmitState.SUBMITTING;

  const { t } = useTranslation();

  return (
    <div>
      {submitState === SubmitState.SUBMITTING ? (
        <Alert variant="info">{t("common.saving", "Saving")}...</Alert>
      ) : null}
      {submitState === SubmitState.SUCCESS ? (
        <Alert variant="success" dismissible onClose={dismissAlert}>
          {t("common.saveSuccess", "Saved changes.")}
        </Alert>
      ) : null}
      {submitState === SubmitState.ERROR ? (
        <Alert variant="danger" dismissible onClose={dismissAlert}>
          {`${t("common.saveFailed", "Saving failed")}: ${submitError}`}
        </Alert>
      ) : null}
      <FormGroup className="mb-3" controlId={`${idPrefix}-email-from`}>
        <FormLabel>Email &quot;From&quot; address</FormLabel>
        <FormControl
          aria-describedby={`${idPrefix}-email-from-description`}
          type="text"
          value={from}
          disabled={shouldDisableForm}
          onChange={onFromChange}
        />
        <FormText id={`${idPrefix}-email-from-description`}>
          The credentials you configured for <code>MAIL_URL</code> must be able
          to send email as this address.
        </FormText>
      </FormGroup>
      <FormGroup
        className="mb-3"
        controlId={`${idPrefix}-email-enroll-subject`}
      >
        <FormLabel>New user invite email subject</FormLabel>
        <FormControl
          aria-describedby={`${idPrefix}-email-enroll-subject-description`}
          type="text"
          value={enrollAccountSubject}
          disabled={shouldDisableForm}
          onChange={onEnrollSubjectChange}
        />
        <FormText id={`${idPrefix}-email-enroll-subject-description`} muted>
          This is a Mustache template. The only variable available is:{" "}
          <code>{"{{siteName}}"}</code>
          {" (domain name)."}
        </FormText>
      </FormGroup>
      <FormGroup
        className="mb-3"
        controlId={`${idPrefix}-email-enroll-message`}
      >
        <FormLabel>New user invite email contents</FormLabel>
        <FormControl
          aria-describedby={`${idPrefix}-email-enroll-message-description`}
          as="textarea"
          rows={8}
          value={enrollAccountMessage}
          disabled={shouldDisableForm}
          onChange={onEnrollMessageChange}
        />
        <FormText id={`${idPrefix}-email-enroll-message-description`} muted>
          This is a Mustache template. Available variables are:
          <ul>
            <li>
              <code>{"{{&url}}"}</code> (user&apos;s invite link, the ampersand
              is required to avoid HTML escaping which will break the link)
            </li>
            <li>
              <code>{"{{email}}"}</code> (user&apos;s email address, so they can
              know what email address to use as their username in the future)
            </li>
            <li>
              <code>{"{{siteName}}"}</code> (domain name of this site)
            </li>
            <li>
              <code>{"{{huntNamesCommaSeparated}}"}</code> (a string containing
              a comma-separated list of the hunts the user is being invited to)
            </li>
            <li>
              <code>{"{{#huntNamesCount}}"}</code>/
              <code>{"{{/huntNamesCount}}"}</code> (start/end of conditional
              block that will only be rendered if the user is being invited to
              at least one hunt)
            </li>
            <li>
              <code>{"{{mailingListsCommaSeparated}}"}</code> (a string
              containing a comma-separated list of the mailing lists the user
              has been added to)
            </li>
            <li>
              <code>{"{{#mailingListsCount}}"}</code>/
              <code>{"{{/mailingListsCount}}"}</code> (start/end of conditional
              block that will only be rendered if the user is being added to at
              least one mailing list)
            </li>
          </ul>
        </FormText>
      </FormGroup>
      <FormGroup
        className="mb-3"
        controlId={`${idPrefix}-email-existing-join-subject`}
      >
        <FormLabel>Existing user added-to-hunt email subject</FormLabel>
        <FormControl
          aria-describedby={`${idPrefix}-email-existing-join-subject-description`}
          type="text"
          value={existingJoinSubject}
          disabled={shouldDisableForm}
          onChange={onJoinSubjectChange}
        />
        <FormText
          id={`${idPrefix}-email-existing-join-subject-description`}
          muted
        >
          This is a Mustache template. The following variables are available:
          <ul>
            <li>
              <code>{"{{siteName}}"}</code> (domain name of this site)
            </li>
            <li>
              <code>{"{{huntName}}"}</code> (name of the hunt the user is being
              invited to)
            </li>
          </ul>
        </FormText>
      </FormGroup>
      <FormGroup
        className="mb-3"
        controlId={`${idPrefix}-email-existing-join-message`}
      >
        <FormLabel>Existing user added-to-hunt email contents</FormLabel>
        <FormControl
          aria-describedby={`${idPrefix}-email-existing-join-message-description`}
          as="textarea"
          rows={8}
          value={existingJoinMessage}
          disabled={shouldDisableForm}
          onChange={onJoinMessageChange}
        />
        <FormText
          id={`${idPrefix}-email-existing-join-message-description`}
          muted
        >
          This is a Mustache template. Available variables are:
          <ul>
            <li>
              <code>{"{{email}}"}</code> (user&apos;s email address, so they can
              know what email address of the dozen that the user might have that
              forward to the same inbox this message was sent to)
            </li>
            <li>
              <code>{"{{huntName}}"}</code> (name of the hunt the recipient is
              being added to)
            </li>
            <li>
              <code>{"{{siteName}}"}</code> (domain name of this site)
            </li>
            <li>
              <code>{"{{joinerName}}"}</code> (if available, the display name of
              the user who invited the recipient of the email to the hunt in
              question)
            </li>
            <li>
              <code>{"{{mailingListsCommaSeparated}}"}</code> (a string
              containing a comma-separated list of the mailing lists the user
              has been added to)
            </li>
            <li>
              <code>{"{{#mailingListsCount}}"}</code>/
              <code>{"{{/mailingListsCount}}"}</code> (start/end of conditional
              block that will only be rendered if the user is being added to at
              least one mailing list)
            </li>
          </ul>
        </FormText>
      </FormGroup>
      <ActionButtonRow>
        <Button
          variant="primary"
          onClick={saveConfig}
          disabled={shouldDisableForm}
        >
          {t("common.save", "Save")}
        </Button>
      </ActionButtonRow>
    </div>
  );
};

const EmailConfigSection = () => {
  const config = useTracker(() => {
    return Settings.findOne({ name: "email.branding" });
  }, []);
  const configured = !!config?.value.from;
  const badgeVariant = configured ? "success" : "warning";
  return (
    <Section id="email">
      <SectionHeader>
        <SectionHeaderLabel>Email configuration</SectionHeaderLabel>
        <Badge bg={badgeVariant}>
          {configured ? "Configured" : "Unconfigured"}
        </Badge>
      </SectionHeader>
      <p>Jolly Roger sends email for a few reasons:</p>
      <ul>
        <li>When a user is first invited to Jolly Roger</li>
        <li>When an existing user is added to a particular Hunt</li>
        <li>When a user initiates a password reset</li>
      </ul>
      <p>
        This section allows setting the &quot;From&quot; address, as well as
        providing subject and content templates for the enrollment and
        existing-user-hunt-added emails.
      </p>
      <p>
        Most of these fields are interpreted as Mustache templates. See{" "}
        <a
          target="_blank"
          rel="noopener noreferrer"
          href="https://github.com/janl/mustache.js"
        >
          the mustache.js docs
        </a>{" "}
        for an overview of the supported syntax. The <code>view</code>
        variables available to each context are described below.
      </p>
      <EmailConfigForm initialConfig={config} />
    </Section>
  );
};

const DiscordOAuthForm = ({ oauthSettings }: { oauthSettings: any }) => {
  const [clientId, setClientId] = useState<string>(oauthSettings?.appId ?? "");
  const [clientSecret, setClientSecret] = useState<string>(
    oauthSettings?.secret ?? "",
  );
  const [submitState, setSubmitState] = useState(SubmitState.IDLE);
  const [submitError, setSubmitError] = useState("");

  const dismissAlert = useCallback(() => {
    setSubmitState(SubmitState.IDLE);
  }, []);

  const onClientIdChange: NonNullable<FormControlProps["onChange"]> =
    useCallback((e) => {
      setClientId(e.currentTarget.value);
    }, []);

  const onClientSecretChange: NonNullable<FormControlProps["onChange"]> =
    useCallback((e) => {
      setClientSecret(e.currentTarget.value);
    }, []);

  const onSubmitOauthConfiguration = useCallback(
    (e: React.SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();

      const trimmedClientId = clientId.trim();
      const trimmedClientSecret = clientSecret.trim();

      if (trimmedClientId.length > 0 && trimmedClientSecret.length === 0) {
        setSubmitError(
          "You appear to be clearing the secret but not the client ID.  Please provide a secret.",
        );
        setSubmitState(SubmitState.ERROR);
      } else {
        setSubmitState(SubmitState.SUBMITTING);
        configureDiscordOAuthClient.call(
          {
            clientId: trimmedClientId !== "" ? trimmedClientId : undefined,
            clientSecret:
              trimmedClientSecret !== "" ? trimmedClientSecret : undefined,
          },
          (err) => {
            if (err) {
              setSubmitError(err.message);
              setSubmitState(SubmitState.ERROR);
            } else {
              setSubmitState(SubmitState.SUCCESS);
            }
          },
        );
      }
    },
    [clientId, clientSecret],
  );

  const idPrefix = useId();

  const { t } = useTranslation();

  const shouldDisableForm = submitState === SubmitState.SUBMITTING;
  const configured = !!oauthSettings;
  const secretPlaceholder = configured
    ? "<configured secret not revealed>"
    : "";
  return (
    <div>
      {submitState === SubmitState.SUBMITTING ? (
        <Alert variant="info">{t("common.saving", "Saving")}...</Alert>
      ) : null}
      {submitState === SubmitState.SUCCESS ? (
        <Alert variant="success" dismissible onClose={dismissAlert}>
          {t("common.saveSuccess", "Saved changes.")}
        </Alert>
      ) : null}
      {submitState === SubmitState.ERROR ? (
        <Alert variant="danger" dismissible onClose={dismissAlert}>
          {`${t("common.saveFailed", "Saving failed")}: ${submitError}`}
        </Alert>
      ) : null}

      {/* TODO: UI for client ID and client secret */}
      <form onSubmit={onSubmitOauthConfiguration}>
        <FormGroup className="mb-3" controlId={`${idPrefix}-discord-client-id`}>
          <FormLabel>Client ID</FormLabel>
          <FormControl
            type="text"
            placeholder=""
            value={clientId}
            disabled={shouldDisableForm}
            onChange={onClientIdChange}
          />
        </FormGroup>
        <FormGroup
          className="mb-3"
          controlId={`${idPrefix}-discord-client-secret`}
        >
          <FormLabel>Client Secret</FormLabel>
          <FormControl
            type="text"
            placeholder={secretPlaceholder}
            value={clientSecret}
            disabled={shouldDisableForm}
            onChange={onClientSecretChange}
          />
        </FormGroup>
        <ActionButtonRow>
          <Button variant="primary" type="submit" disabled={shouldDisableForm}>
            {t("common.save", "Save")}
          </Button>
        </ActionButtonRow>
      </form>
    </div>
  );
};

const DiscordBotForm = ({
  botToken: initialBotToken,
}: {
  botToken?: string;
}) => {
  const [botToken, setBotToken] = useState(initialBotToken ?? "");
  const [submitState, setSubmitState] = useState(SubmitState.IDLE);
  const [submitError, setSubmitError] = useState("");

  const dismissAlert = useCallback(() => {
    setSubmitState(SubmitState.IDLE);
  }, []);

  const onBotTokenChange: NonNullable<FormControlProps["onChange"]> =
    useCallback((e) => {
      setBotToken(e.currentTarget.value);
    }, []);

  const onSubmitBotToken = useCallback(
    (e: React.SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      const trimmedBotToken = botToken.trim();

      setSubmitState(SubmitState.SUBMITTING);
      configureDiscordBot.call(
        {
          token: trimmedBotToken !== "" ? trimmedBotToken : undefined,
        },
        (err) => {
          if (err) {
            setSubmitError(err.message);
            setSubmitState(SubmitState.ERROR);
          } else {
            setSubmitState(SubmitState.SUCCESS);
          }
        },
      );
    },
    [botToken],
  );

  const idPrefix = useId();

  const { t } = useTranslation();

  const shouldDisableForm = submitState === SubmitState.SUBMITTING;
  return (
    <div>
      {submitState === SubmitState.SUBMITTING ? (
        <Alert variant="info">{t("common.saving", "Saving")}...</Alert>
      ) : null}
      {submitState === SubmitState.SUCCESS ? (
        <Alert variant="success" dismissible onClose={dismissAlert}>
          {t("common.saveSuccess", "Saved changes.")}
        </Alert>
      ) : null}
      {submitState === SubmitState.ERROR ? (
        <Alert variant="danger" dismissible onClose={dismissAlert}>
          {`${t("common.saveFailed", "Saving failed")}: ${submitError}`}
        </Alert>
      ) : null}

      <form onSubmit={onSubmitBotToken}>
        <FormGroup className="mb-3" controlId={`${idPrefix}-discord-bot-token`}>
          <FormLabel>Bot token</FormLabel>
          <FormControl
            type="text"
            placeholder=""
            value={botToken}
            disabled={shouldDisableForm}
            onChange={onBotTokenChange}
          />
        </FormGroup>
        <ActionButtonRow>
          <Button variant="primary" type="submit" disabled={shouldDisableForm}>
            {t("common.save", "Save")}
          </Button>
        </ActionButtonRow>
      </form>
    </div>
  );
};

const DiscordGuildForm = ({
  guild: initialGuild,
}: {
  // initial value from settings
  guild?: DiscordGuildType;
}) => {
  useTypedSubscribe(discordGuildsAll);
  const guilds = useTracker(() => {
    return DiscordCache.find(
      { type: "guild" },
      { projection: { "object.id": 1, "object.name": 1 } },
    ).map((c) => c.object as SavedDiscordObjectType);
  }, []);
  const [guildId, setGuildId] = useState(initialGuild?.id ?? "");
  const [submitState, setSubmitState] = useState(SubmitState.IDLE);
  const [submitError, setSubmitError] = useState("");

  const dismissAlert = useCallback(() => {
    setSubmitState(SubmitState.IDLE);
  }, []);

  const onSelectedGuildChange: NonNullable<FormControlProps["onChange"]> =
    useCallback((e) => {
      const newValue =
        e.currentTarget.value === "empty" ? "" : e.currentTarget.value;
      setGuildId(newValue);
    }, []);

  const onSaveGuild = useCallback(
    (e: React.SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();

      const guild = guilds.find((g) => g.id === guildId);
      setSubmitState(SubmitState.SUBMITTING);
      configureDiscordBotGuild.call({ guild }, (err) => {
        if (err) {
          setSubmitError(err.message);
          setSubmitState(SubmitState.ERROR);
        } else {
          setSubmitState(SubmitState.SUCCESS);
        }
      });
    },
    [guilds, guildId],
  );

  const idPrefix = useId();

  const { t } = useTranslation();

  const shouldDisableForm = submitState === SubmitState.SUBMITTING;
  const noneOption = {
    id: "empty",
    name: "No guild assigned",
  };
  const formOptions = [noneOption, ...guilds];
  return (
    <div>
      {submitState === SubmitState.SUBMITTING ? (
        <Alert variant="info">{t("common.saving", "Saving")}...</Alert>
      ) : null}
      {submitState === SubmitState.SUCCESS ? (
        <Alert variant="success" dismissible onClose={dismissAlert}>
          {t("common.saveSuccess", "Saved changes.")}
        </Alert>
      ) : null}
      {submitState === SubmitState.ERROR ? (
        <Alert variant="danger" dismissible onClose={dismissAlert}>
          {`${t("common.saveFailed", "Saving failed")}: ${submitError}`}
        </Alert>
      ) : null}

      <form onSubmit={onSaveGuild}>
        <FormGroup className="mb-3" controlId={`${idPrefix}-discord-bot-guild`}>
          <FormLabel>Guild</FormLabel>
          <FormControl
            as="select"
            type="text"
            value={guildId}
            disabled={shouldDisableForm}
            onChange={onSelectedGuildChange}
          >
            {formOptions.map(({ id, name }) => {
              return (
                <option key={id} value={id}>
                  {name}
                </option>
              );
            })}
          </FormControl>
        </FormGroup>
        <ActionButtonRow>
          <Button variant="primary" type="submit" disabled={shouldDisableForm}>
            {t("common.save", "Save")}
          </Button>
        </ActionButtonRow>
      </form>
    </div>
  );
};

const DiscordIntegrationSection = () => {
  const enabled = useTracker(() => !Flags.active("disable.discord"), []);
  const oauthSettings = useTracker(
    () => ServiceConfiguration.configurations.findOne({ service: "discord" }),
    [],
  );
  const { botToken, guild } = useTracker(() => {
    const botSetting = Settings.findOne({ name: "discord.bot" });
    const guildSetting = Settings.findOne({ name: "discord.guild" });
    return {
      botToken: botSetting?.value.token,
      guild: guildSetting?.value.guild,
    };
  }, []);

  const onToggleEnabled = useCallback(() => {
    const newValue = !enabled;
    const ffValue = newValue ? "off" : ("on" as const);
    setFeatureFlag.call({ name: "disable.discord", type: ffValue });
  }, [enabled]);

  const configured = !!oauthSettings;
  const headerBadgeVariant = configured ? "success" : "warning";
  const clientId = oauthSettings?.appId;
  const addGuildLink = `https://discord.com/api/oauth2/authorize?client_id=${clientId}&scope=bot&permissions=8`;
  const oauthBadgeLabel = oauthSettings ? "configured" : "unconfigured";
  const oauthBadgeVariant = oauthSettings ? "success" : "warning";
  const botBadgeLabel = botToken ? "configured" : "unconfigured";
  const botBadgeVariant = botToken ? "success" : "warning";
  const guildBadgeLabel = guild ? "configured" : "unconfigured";
  const guildBadgeVariant = guild ? "success" : "warning";
  return (
    <Section id="discord">
      <SectionHeader>
        <SectionHeaderLabel>Discord integration</SectionHeaderLabel>
        <Badge bg={headerBadgeVariant}>
          {configured ? "Configured" : "Unconfigured"}
        </Badge>
        {configured && (
          <SectionHeaderButtons>
            <FeatureToggle
              enabled={enabled}
              onToggleEnabled={onToggleEnabled}
            />
          </SectionHeaderButtons>
        )}
      </SectionHeader>

      <p>
        Jolly Roger supports a Discord integration, where this instance connects
        to Discord as a bot user with several useful capabilities.
      </p>
      <ul>
        <li>
          It can invite users to a guild (&quot;server&quot;) that it is a
          member of
        </li>
        <li>
          It can send messages to a channel on new puzzle creation, or when a
          puzzle is solved
        </li>
        <li>
          It can send messages to a channel when a new announcement is created
        </li>
        <li>
          It can send messages to a channel when users write chat messages on
          puzzle pages
        </li>
      </ul>
      <p>
        There are multiple pieces to Jolly Roger&apos;s Discord integration
        capabilities:
      </p>
      <ol>
        <li>
          The OAuth client, which allows Jolly Roger to have users link their
          Discord account to their Jolly Roger account. This enables Jolly Roger
          to correlate chat messages sent on Discord with user accounts within
          Jolly Roger.
        </li>
        <li>
          The bot account, which allows Jolly Roger to programmatically manage
          guild (&quot;server&quot;) invitations to members.
        </li>
        <li>
          Guild selection, since Discord bots can be part of multiple guilds.
        </li>
      </ol>

      <Subsection>
        <SubsectionHeader>
          <span>OAuth client</span>{" "}
          <Badge bg={oauthBadgeVariant}>{oauthBadgeLabel}</Badge>
        </SubsectionHeader>
        <p>
          Jolly Roger can allow Discord users to grant limited access to their
          Discord account for the purposes of adding them to a guild and linking
          their chat messages between the two services.
        </p>
        <p>To enable Discord OAuth integration, you will need to:</p>
        <ol>
          <li>
            Create a new Discord application at{" "}
            <a href="https://discord.com/developers/applications">
              https://discord.com/developers/applications
            </a>
          </li>
          <li>
            In the OAuth2 section, add a redirect pointing to{" "}
            <span>{Meteor.absoluteUrl("/_oauth/discord")}</span>
          </li>
          <li>In the Bot section, create a bot account.</li>
          <li>
            Copy the Client ID and Client Secret from the &quot;General
            Information&quot; section and paste them here below.
          </li>
          <li>Copy the Token from the Bot section and paste it below.</li>
          <li>Click the save button below.</li>
          <li>
            Then, after you have successfully saved the client secret and bot
            token: as the guild (&quot;server&quot;) owner,{" "}
            <a href={addGuildLink}>add the bot to your Discord guild here</a>.
          </li>
        </ol>
        <DiscordOAuthForm oauthSettings={oauthSettings} />
      </Subsection>

      <Subsection>
        <SubsectionHeader>
          <span>Bot account</span>{" "}
          <Badge bg={botBadgeVariant}>{botBadgeLabel}</Badge>
        </SubsectionHeader>
        <p>
          Since Discord only allows guild invitations to be managed by bot
          accounts, to use Jolly Roger to automate Discord guild membership, you
          must create a bot account, save its token here, and then add it to the
          guild for which you wish to automate invites.
        </p>
        <DiscordBotForm botToken={botToken} />
      </Subsection>

      <Subsection>
        <SubsectionHeader>
          <span>Guild</span>{" "}
          <Badge bg={guildBadgeVariant}>{guildBadgeLabel}</Badge>
        </SubsectionHeader>
        <p>
          Since bots can be part of multiple guilds, you&apos;ll need to specify
          which one you want Jolly Roger to add users to. Note that Discord bots
          can only add other users to guilds which they are already a member of,
          so if you see no guilds selectable here, you may need to first{" "}
          <a href={addGuildLink}>add the bot to your guild</a>.
        </p>

        <DiscordGuildForm guild={guild} />
      </Subsection>
    </Section>
  );
};

const BrandingTeamName = () => {
  const initialTeamName = useTracker(() => {
    const teamNameSetting = Settings.findOne({ name: "teamname" });
    return teamNameSetting?.value.teamName;
  }, []);

  const [teamName, setTeamName] = useState(initialTeamName ?? "");
  const [submitState, setSubmitState] = useState(SubmitState.IDLE);
  const [submitError, setSubmitError] = useState("");

  const onTeamNameChange: NonNullable<FormControlProps["onChange"]> =
    useCallback((e) => {
      setTeamName(e.currentTarget.value);
    }, []);

  const dismissAlert = useCallback(() => {
    setSubmitState(SubmitState.IDLE);
  }, []);

  const onSubmit = useCallback(
    (e: React.SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      setSubmitState(SubmitState.SUBMITTING);
      configureTeamName.call(
        {
          teamName: teamName !== "" ? teamName : undefined,
        },
        (err) => {
          if (err) {
            setSubmitError(err.message);
            setSubmitState(SubmitState.ERROR);
          } else {
            setSubmitState(SubmitState.SUCCESS);
          }
        },
      );
    },
    [teamName],
  );

  const idPrefix = useId();

  const { t } = useTranslation();

  const shouldDisableForm = submitState === SubmitState.SUBMITTING;
  return (
    <div>
      {submitState === SubmitState.SUBMITTING ? (
        <Alert variant="info">{t("common.saving", "Saving")}...</Alert>
      ) : null}
      {submitState === SubmitState.SUCCESS ? (
        <Alert variant="success" dismissible onClose={dismissAlert}>
          {t("common.saveSuccess", "Saved changes.")}
        </Alert>
      ) : null}
      {submitState === SubmitState.ERROR ? (
        <Alert variant="danger" dismissible onClose={dismissAlert}>
          {`${t("common.saveFailed", "Saving failed")}: ${submitError}`}
        </Alert>
      ) : null}

      <form onSubmit={onSubmit}>
        <FormGroup
          className="mb-3"
          controlId={`${idPrefix}-jr-setup-edit-team-name`}
        >
          <FormLabel>{t("serverSetup.teamName", "Team name")}</FormLabel>
          <FormControl
            type="text"
            placeholder=""
            value={teamName}
            disabled={shouldDisableForm}
            onChange={onTeamNameChange}
          />
        </FormGroup>
        <ActionButtonRow>
          <Button variant="primary" type="submit" disabled={shouldDisableForm}>
            {t("common.save", "Save")}
          </Button>
        </ActionButtonRow>
      </form>
    </div>
  );
};

const BrandingRow = styled.div`
  &:not(:last-child) {
    margin-bottom: 8px;
  }
`;

const BrandingRowContent = styled.div`
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: flex-start;
`;

const BrandingRowImage = styled.div<{
  $backgroundImage: string;
  $backgroundSize: string;
}>`
  width: 200px;
  height: 200px;
  background-position: center;
  background-repeat: no-repeat;
  background-image: url(${(props) => props.$backgroundImage});
  background-size: ${(props) => props.$backgroundSize};
`;

const BrandingAssetRow = ({
  asset,
  backgroundSize,
  children,
}: {
  asset: string;
  backgroundSize?: string;
  children?: ReactNode;
}) => {
  const [submitState, setSubmitState] = useState(SubmitState.IDLE);
  const [submitError, setSubmitError] = useState("");

  const dismissAlert = useCallback(() => {
    setSubmitState(SubmitState.IDLE);
  }, []);

  const onFileSelected = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        const file = e.target.files[0]!;
        const UPLOAD_SIZE_LIMIT = 1024 * 1024; // 1 MiB
        if (file.size > UPLOAD_SIZE_LIMIT) {
          setSubmitError(
            `${file.name} is too large at ${file.size} bytes (limit is ${UPLOAD_SIZE_LIMIT})`,
          );
          setSubmitState(SubmitState.ERROR);
          return;
        }
        setSubmitState(SubmitState.SUBMITTING);
        generateUploadToken.call(
          { assetName: asset, assetMimeType: file.type },
          (err, uploadToken) => {
            if (err) {
              setSubmitError(err.message);
              setSubmitState(SubmitState.ERROR);
            } else {
              fetch(`/asset/${uploadToken}`, {
                method: "POST",
                mode: "cors",
                cache: "no-cache",
                headers: {
                  "Content-Type": file.type,
                },
                body: file,
              })
                .then((resp: Response) => {
                  if (resp.ok) {
                    setSubmitState(SubmitState.SUCCESS);
                  } else {
                    setSubmitError(`${resp.status} ${resp.statusText}`);
                    setSubmitState(SubmitState.ERROR);
                  }
                })
                .catch((error: Error) => {
                  setSubmitError(error.message);
                  setSubmitState(SubmitState.ERROR);
                });
            }
          },
        );
      }
    },
    [asset],
  );

  const { t } = useTranslation();

  // If no BlobMapping is present for this asset, fall back to the default one from the public/images folder
  const blobUrl = useTracker(() => lookupUrl(asset), [asset]);
  return (
    <BrandingRow>
      {submitState === SubmitState.SUBMITTING ? (
        <Alert variant="info">{t("common.saving", "Saving")}...</Alert>
      ) : null}
      {submitState === SubmitState.SUCCESS ? (
        <Alert variant="success" dismissible onClose={dismissAlert}>
          {t("common.saveSuccess", "Saved changes.")}
        </Alert>
      ) : null}
      {submitState === SubmitState.ERROR ? (
        <Alert variant="danger" dismissible onClose={dismissAlert}>
          {`${t("common.saveFailed", "Saving failed")}: ${submitError}`}
        </Alert>
      ) : null}
      <BrandingRowContent>
        <BrandingRowImage
          $backgroundImage={blobUrl}
          $backgroundSize={backgroundSize ?? "auto"}
        />
        <label htmlFor={`asset-input-${asset}`}>
          <div>{asset}</div>
          <div>{children}</div>
          <input
            id={`asset-input-${asset}`}
            type="file"
            onChange={onFileSelected}
          />
        </label>
      </BrandingRowContent>
    </BrandingRow>
  );
};

const BrandingSection = () => {
  const { t } = useTranslation();
  return (
    <Section id="branding">
      <SectionHeader>
        <SectionHeaderLabel>Branding</SectionHeaderLabel>
      </SectionHeader>
      <Subsection>
        <SubsectionHeader>
          <span>{t("serverSetup.teamName", "Team name")}</span>
        </SubsectionHeader>
        <p>{t("serverSetup.teamNameHelp", "The team name is displayed:")}</p>
        <ul>
          <li>{t("serverSetup.teamNameHelp1", "on the login page")}</li>
          <li>
            {t(
              "serverSetup.teamNameHelp2",
              "in the filenames of any Google Docs/Sheets created by Jolly Roger",
            )}
          </li>
          <li>
            {t(
              "serverSetup.teamNameHelp3",
              "and anywhere else we may refer to the team that owns this Jolly Roger instance.",
            )}
          </li>
        </ul>
        <BrandingTeamName />
      </Subsection>
      {/* Adding a new branding asset? Make sure to add it to imports/server/lookupUrl.ts as well */}
      <Subsection>
        <SubsectionHeader>
          <span>Essential imagery</span>
        </SubsectionHeader>
        <BrandingAssetRow asset="brand.png">
          Brand icon, 50x50 pixels, shown in the top left of all logged-in pages
        </BrandingAssetRow>
        <BrandingAssetRow asset="brand@2x.png">
          Brand icon @ 2x res for high-DPI displays, 100x100 pixels, shown in
          the top left of all logged-in pages.
        </BrandingAssetRow>
        <BrandingAssetRow asset="hero.png" backgroundSize="contain">
          Hero image, approximately 510x297 pixels, shown on the
          login/enroll/password-reset pages.
        </BrandingAssetRow>
        <BrandingAssetRow asset="hero@2x.png" backgroundSize="contain">
          Hero image @ 2x res for high-DPI displays, approximately 1020x595
          pixels, shown on the login/enroll/password-reset pages.
        </BrandingAssetRow>
      </Subsection>
      <Subsection>
        <SubsectionHeader>
          <span>Favicons and related iconography</span>
        </SubsectionHeader>
        <BrandingAssetRow asset="android-chrome-192x192.png">
          Android Chrome favicon at 192x192 pixels
        </BrandingAssetRow>
        <BrandingAssetRow
          asset="android-chrome-512x512.png"
          backgroundSize="contain"
        >
          Android Chrome favicon at 512x512 pixels
        </BrandingAssetRow>
        <BrandingAssetRow asset="apple-touch-icon.png">
          Square Apple touch icon at 180x180 pixels
        </BrandingAssetRow>
        <BrandingAssetRow asset="favicon-16x16.png">
          Favicon as PNG at 16x16 pixels
        </BrandingAssetRow>
        <BrandingAssetRow asset="favicon-32x32.png">
          Favicon as PNG at 32x32 pixels
        </BrandingAssetRow>
        <BrandingAssetRow asset="mstile-150x150.png">
          Tile used by Windows, IE, and Edge, as PNG at 150x150 pixels
        </BrandingAssetRow>
        <BrandingAssetRow
          asset="safari-pinned-tab.svg"
          backgroundSize="contain"
        >
          Black-and-transparent SVG used by Safari for pinned tabs
        </BrandingAssetRow>
      </Subsection>
    </Section>
  );
};

const CircuitBreaker = styled.div`
  margin-bottom: 16px;
`;

const CircuitBreakerRow = styled.div`
  display: flex;
  flex-direction: row;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 8px;
  background: ${(props) => props.theme.colors.setupPageCircuitBreakerHeaderBackground};
  padding-top: 4px;
  padding-bottom: 4px;
  padding-right: 4px;
`;

const CircuitBreakerLabel = styled.div`
  font-size: 16px;
  flex: 1 1 auto;
`;

const CircuitBreakerButtons = styled.div`
  flex: 0 0 auto;

  button {
    margin-left: 8px;
  }
`;

const CircuitBreakerControl = ({
  title,
  flagName,
  children,
}: {
  // What do you call this circuit breaker?
  title: string;

  // What is the database name for this flag
  flagName: (typeof FlagNames)[number];

  // some explanation of what this feature flag controls and why you might want to toggle it.
  children: React.ReactNode;
}) => {
  // disabled should be false if the circuit breaker is not intentionally disabling the feature,
  // and true if the feature is currently disabled.
  // most features will have false here most of the time.
  const featureDisabled = useTracker(() => Flags.active(flagName), [flagName]);

  const onChangeCb = useCallback(() => {
    const desiredState = !featureDisabled;
    setFeatureFlag.call({ name: flagName, type: desiredState ? "on" : "off" });
  }, [flagName, featureDisabled]);

  // Is the feature that this circuit breaker disables currently available?
  const featureIsEnabled = !featureDisabled;

  return (
    <CircuitBreaker>
      <CircuitBreakerRow>
        <CircuitBreakerLabel>{title}</CircuitBreakerLabel>
        <CircuitBreakerButtons>
          <FeatureToggle
            enabled={featureIsEnabled}
            onToggleEnabled={onChangeCb}
          />
        </CircuitBreakerButtons>
      </CircuitBreakerRow>
      <div>{children}</div>
    </CircuitBreaker>
  );
};

const CircuitBreakerSection = () => {
  return (
    <Section id="circuit-breakers">
      <SectionHeader>Circuit breakers</SectionHeader>
      <p>
        Jolly Roger has several features which can be responsible for high
        server load or increased latency. We allow them to be disabled at
        runtime to enable graceful degradation if your deployment is having
        issues.
      </p>
      <CircuitBreakerControl
        title="Drive permission sharing"
        flagName="disable.gdrive_permissions"
      >
        <p>
          When Jolly Roger creates a spreadsheet or document, we grant anonymous
          access to the sheet or doc by link. This has the unfortunate effect of
          making all viewers appear unidentified, e.g. Anonymous Aardvark, since
          otherwise Google Doc scripting tools could be used to harvest
          information about anyone who opens a link viewers.
        </p>
        <p>
          If, however, either the document or a folder that is an ancestor of
          the document has been explicitly shared with a particular google
          account, then that user&apos;s identity will be revealed in the
          document, which means you can see who it is editing or highlighting
          what cell in the spreadsheet and whatnot.
        </p>
        <p>
          Our current approach to granting these permissions only requires
          making a single grant per user per hunt, which should theoretically be
          well within Google&apos;s rate limits, but in practice we&apos;ve
          occasionally seen issues.
        </p>
        <p>
          Disabling this feature means that Jolly Roger will not attempt to
          share folders to users that have linked their Google identity. As a
          result, newly added users will show up as anonymous animals. If the
          feature is subsequently enabled, we will attempt to add the missing
          permissions whenever that user next loads a spreadsheet iframe.
        </p>
      </CircuitBreakerControl>
      <CircuitBreakerControl
        title="Drive fetching Google Drive activity"
        flagName="disable.gdrive_document_activity"
      >
        <p>
          Jolly Roger periodically attempts to fetch recent changes to Google
          Drive documents for display in activity data. There is some
          possibility that these fetches could exhaust our rate limits with the
          Google Drive.
        </p>
        <p>
          Disabling this feature means that Jolly Roger will continue to create
          documents, but will not attempt to monitor them for updates. As a
          result, we will hide activity data about Google Drive file edits.
        </p>
      </CircuitBreakerControl>
      <CircuitBreakerControl title="WebRTC calls" flagName="disable.webrtc">
        <p>
          Jolly Roger has support for making WebRTC audio calls built into each
          puzzle page. Jolly Roger provides both the signaling server and a
          &quot;selective forwarding unit&quot;, through which all calls are
          forwarded. While our experience has been that the resource usage of
          this feature is quite low, it is likely the most resource intensive
          feature of Jolly Roger.
        </p>
        <p>
          Disabling this feature means that Jolly Roger will not show an
          audiocall section in the UI on the puzzle page, nor will clients join
          calls. The server will still service some WebRTC-related subscriptions
          and methods, but most will fail, and once the flag is flipped we
          expect clients to not even try.
        </p>
      </CircuitBreakerControl>
      <CircuitBreakerControl
        title="WebRTC call spectrograms"
        flagName="disable.spectra"
      >
        <p>
          In the WebRTC call UI, we show audio activity via spectrograms.
          However, this is expensive, since it involves doing FFTs and updating
          visualizations every frame, for every client. We provide a feature
          flag to disable these spectra.
        </p>
        <p>
          Disabling this feature means that Jolly Roger will not show any visual
          indicator of who in a call is talking, but will use less CPU and
          battery for members of WebRTC calls.
        </p>
      </CircuitBreakerControl>
      <CircuitBreakerControl title="Dingwords" flagName="disable.dingwords">
        <p>
          User-specified &quot;dingwords&quot; allow users to get notified if
          anyone mentions a word of particular significance to the user in any
          of the puzzle chats, so that they can potentially contribute. However,
          this involves doing substantial matching work for every chat message
          sent. We&apos;ve found the resulting production CPU load to be
          manageable, but it is possible to disable this feature if it is
          causing issues.
        </p>
        <p>
          Disabling this feature means that Jolly Roger will no longer do
          expensive work on each chat message sent, and no new dingword
          notifications will be generated or displayed.
        </p>
      </CircuitBreakerControl>
      <CircuitBreakerControl
        title="Attention reporting"
        flagName="disable.attention_reporting"
      >
        <p>
          Every open Jolly Roger tab reports which hunt and puzzle it&apos;s on,
          and whether it&apos;s visible and focused. Each report is a method
          call and a write to a log that we keep for later analysis, and tabs
          report every time the user switches between tabs or windows.
        </p>
        <p>
          Disabling this feature stops that attention reporting (and cleans up
          any open records by explicitly treating them as closed). When
          it&apos;s re-enabled, open tabs report their current state again, but
          anything that happened while it was disabled is lost.
        </p>
      </CircuitBreakerControl>
      <CircuitBreakerControl
        title="Live attention presence"
        flagName="disable.attention_reducer"
      >
        <p>
          Jolly Roger records which tabs a user has open and what they&apos;re
          focused on as a raw event stream, and a background reducer folds that
          log into the live per-tab presence used for real-time displays. The
          reducer runs on a single elected server; if it misbehaves it can be
          paused here.
        </p>
        <p>
          Disabling this feature pauses the reducer, so live attention presence
          stops updating and remains stale until it is re-enabled. Raw activity
          is still recorded, and re-enabling replays everything captured while
          it was off, so no history is lost.
        </p>
      </CircuitBreakerControl>
    </Section>
  );
};

const SetupPage = () => {
  const { t } = useTranslation();
  useBreadcrumb({
    title: t("serverSetup.title", "Server setup"),
    path: "/setup",
  });

  const loading = useTypedSubscribe(settingsAll);
  const canConfigure = isAdmin(useMeteorUser());

  if (loading()) {
    return <div>Loading...</div>;
  }

  if (!canConfigure) {
    return (
      <div>
        <h1>{t("common.notAuthorized", "Not authorized")}</h1>
        <p>
          {t(
            "serverSetup.notAuthorizedMessage",
            `This page allows server admins to reconfigure the server, but
             you're not an admin.`,
          )}
        </p>
      </div>
    );
  }

  return (
    <PageContainer>
      <GoogleIntegrationSection />
      <AWSIntegrationSection />
      <EmailConfigSection />
      <DiscordIntegrationSection />
      <BrandingSection />
      <LanguageSection />
      <CircuitBreakerSection />
    </PageContainer>
  );
};

export default SetupPage;
