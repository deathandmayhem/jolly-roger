import { useTracker } from "meteor/react-meteor-data";
import type React from "react";
import { useCallback, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import ReactTextareaAutosize from "react-textarea-autosize";
import styled from "styled-components";
import Announcements from "../../lib/models/Announcements";
import Hunts from "../../lib/models/Hunts";
import { userHasPermissionForAction } from "../../lib/permission_stubs";
import announcementsForAnnouncementsPage from "../../lib/publications/announcementsForAnnouncementsPage";
import postAnnouncement from "../../methods/postAnnouncement";
import { useBreadcrumb } from "../hooks/breadcrumb";
import { useMeteorUser } from "../hooks/useMeteorUser";
import useTypedSubscribe from "../hooks/useTypedSubscribe";
import indexedDisplayNames from "../indexedDisplayNames";
import Alert from "../rigging/Alert";
import Button from "../rigging/Button";
import FormGroup from "../rigging/FormGroup";
import FormLabel from "../rigging/FormLabel";
import formControlStyle from "../rigging/styling/formControlStyle";
import { ToastWidth } from "../rigging/Toast";
import ActionButtonRow from "./ActionButtonRow";
import AnnouncementToast from "./AnnouncementToast";

enum AnnouncementFormSubmitState {
  IDLE = "idle",
  SUBMITTING = "submitting",
  FAILED = "failed",
}

// Toasts are bounded in width, so the announcement log will only be about this wide.
// Rather than have the input box be much wider than the rest of the page
// content, set the input form width to match.
const StyledTextarea = styled(ReactTextareaAutosize)`
  ${formControlStyle}
`;

const BoundedForm = styled.form`
  width: ${ToastWidth};
`;

const AnnouncementFormInput = ({
  huntId,
  selfDisplayName,
}: {
  huntId: string;
  selfDisplayName: string;
}) => {
  const [message, setMessage] = useState("");
  const [submitState, setSubmitState] = useState(
    AnnouncementFormSubmitState.IDLE,
  );
  const [errorMessage, setErrorMessage] = useState("");

  const onMessageChanged = useCallback(
    (event: React.ChangeEvent<HTMLTextAreaElement>) => {
      setMessage(event.target.value);
    },
    [],
  );

  const postAnnouncementCb = useCallback(() => {
    if (message) {
      setSubmitState(AnnouncementFormSubmitState.SUBMITTING);
      postAnnouncement.call({ huntId, message }, (error) => {
        if (error) {
          setErrorMessage(error.message);
          setSubmitState(AnnouncementFormSubmitState.FAILED);
        } else {
          setErrorMessage("");
          setMessage("");
          setSubmitState(AnnouncementFormSubmitState.IDLE);
        }
      });
    }
  }, [message, huntId]);

  const disabled = submitState === AnnouncementFormSubmitState.SUBMITTING;
  const id = useId();
  const { t } = useTranslation();

  return (
    <BoundedForm>
      {submitState === AnnouncementFormSubmitState.FAILED ? (
        <Alert variant="danger">{errorMessage}</Alert>
      ) : null}
      {message && (
        <AnnouncementToast
          style={{ marginBottom: 8 }}
          displayName={`${selfDisplayName} (preview)`}
          message={message}
          // oxlint-disable-next-line react/purity -- the preview is stamped with the current time
          createdAt={new Date()}
        />
      )}
      <FormGroup controlId={id}>
        <FormLabel>
          {t(
            "announcements.writeAnAnnouncement",
            "Write an announcement: (try to keep it brief and on-point)",
          )}
        </FormLabel>
        <StyledTextarea
          id={id}
          minRows={4}
          autoFocus
          disabled={disabled}
          value={message}
          onChange={onMessageChanged}
        />
      </FormGroup>
      <ActionButtonRow>
        <Button
          variant="primary"
          size="sm"
          disabled={disabled}
          onClick={postAnnouncementCb}
        >
          {t("announcements.send", "Send")}
        </Button>
      </ActionButtonRow>
    </BoundedForm>
  );
};

const AnnouncementsPage = () => {
  const huntId = useParams<"huntId">().huntId!;
  const { t } = useTranslation();

  useBreadcrumb({
    title: t("announcements.breadcrumbTitle", "Announcements"),
    path: `/hunts/${huntId}/announcements`,
  });

  const announcementsLoading = useTypedSubscribe(
    announcementsForAnnouncementsPage,
    { huntId },
  );
  const loading = announcementsLoading();

  const announcements = useTracker(
    () =>
      loading
        ? []
        : Announcements.find(
            { hunt: huntId },
            { sort: { createdAt: -1 } },
          ).fetch(),
    [loading, huntId],
  );
  const displayNames = useTracker(
    () => (loading ? new Map<string, string>() : indexedDisplayNames()),
    [loading],
  );
  const user = useMeteorUser();
  const hunt = useTracker(() => Hunts.findOne(huntId), [huntId]);
  const canCreateAnnouncements = userHasPermissionForAction(
    user,
    hunt,
    "sendAnnouncements",
  );
  const selfDisplayName = user.displayName ?? "???";

  if (loading) {
    return <div>{t("common.loading", "loading")}...</div>;
  }

  return (
    <div>
      <h1>{t("announcements.title", "Announcements")}</h1>
      {canCreateAnnouncements && (
        <AnnouncementFormInput
          huntId={huntId}
          selfDisplayName={selfDisplayName}
        />
      )}
      {/* ostensibly these should be ul and li, but then I have to deal with overriding
          block/inline and default margins and list style type and meh */}
      <div>
        {announcements.map((announcement) => {
          return (
            <AnnouncementToast
              style={{ marginBottom: 8 }}
              key={announcement._id}
              createdAt={announcement.createdAt}
              displayName={displayNames.get(announcement.createdBy) ?? "???"}
              message={announcement.message}
            />
          );
        })}
      </div>
    </div>
  );
};

export default AnnouncementsPage;
