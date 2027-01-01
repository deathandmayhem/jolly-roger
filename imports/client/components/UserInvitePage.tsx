import type { Meteor } from "meteor/meteor";
import { useTracker } from "meteor/react-meteor-data";
import type React from "react";
import { useCallback, useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router";
import styled from "styled-components";
import Hunts from "../../lib/models/Hunts";
import { userHasPermissionForAction } from "../../lib/permission_stubs";
import addHuntUser from "../../methods/addHuntUser";
import bulkAddHuntUsers from "../../methods/bulkAddHuntUsers";
import { useBreadcrumb } from "../hooks/breadcrumb";
import { useMeteorUser } from "../hooks/useMeteorUser";
import Alert from "../rigging/Alert";
import Button from "../rigging/Button";
import type { FormControlProps } from "../rigging/FormControl";
import FormControl from "../rigging/FormControl";
import FormGroup from "../rigging/FormGroup";
import FormLabel from "../rigging/FormLabel";
import FormRow from "../rigging/FormRow";

const BulkError = styled.p`
  white-space: pre-wrap;
`;

const Narrow = styled.div`
  max-width: 800px;
`;

const UserInvitePage = () => {
  const { t } = useTranslation();

  const huntId = useParams<"huntId">().huntId!;
  const navigate = useNavigate();
  useBreadcrumb({
    title: t("invite.breadcrumbTitle", "Invite"),
    path: `/hunts/${huntId}/hunters/invite`,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<Meteor.Error | undefined>(undefined);
  const [email, setEmail] = useState("");
  const [bulkEmails, setBulkEmails] = useState("");
  const [bulkError, setBulkError] = useState<Meteor.Error | undefined>(
    undefined,
  );

  const user = useMeteorUser();
  const hunt = useTracker(() => {
    return Hunts.findOne(huntId);
  }, [huntId]);

  const canDirectInvite = useMemo(() => {
    return userHasPermissionForAction(user, hunt, "inviteUsers");
  }, [user, hunt]);

  const canBulkInvite = useMemo(() => {
    return userHasPermissionForAction(user, hunt, "bulkInviteUsers");
  }, [user, hunt]);

  const onEmailChanged: NonNullable<FormControlProps["onChange"]> = useCallback(
    (e) => {
      setEmail(e.currentTarget.value);
    },
    [],
  );

  const onBulkEmailsChanged: NonNullable<FormControlProps["onChange"]> =
    useCallback((e) => {
      setBulkEmails(e.currentTarget.value);
    }, []);

  const onSubmit = useCallback(
    (e: React.SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      setSubmitting(true);
      addHuntUser.call({ huntId, email }, (inviteError?) => {
        setSubmitting(false);
        if (inviteError) {
          setError(inviteError);
        } else {
          void navigate(`/hunts/${huntId}`);
        }
      });
    },
    [huntId, email, navigate],
  );

  const onBulkSubmit = useCallback(
    (e: React.SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      setSubmitting(true);
      setBulkError(undefined);
      const emails = bulkEmails
        .trim()
        .split("\n")
        .map((addr) => addr.trim());
      bulkAddHuntUsers.call({ huntId, emails }, (bulkInviteError) => {
        setSubmitting(false);
        if (bulkInviteError) {
          setBulkError(bulkInviteError);
        } else {
          setBulkEmails("");
        }
      });
    },
    [huntId, bulkEmails],
  );

  const idPrefix = useId();

  const bulkInvite = useMemo(() => {
    return canBulkInvite ? (
      <Narrow>
        <h2>{t("invite.bulkInvite", "Bulk invite")}</h2>

        {bulkError ? (
          <Alert variant="danger">
            <BulkError>{bulkError.reason}</BulkError>
          </Alert>
        ) : undefined}

        <form onSubmit={onBulkSubmit}>
          <FormGroup controlId={`${idPrefix}-invite-bulk`}>
            <FormLabel>
              {t("invite.bulkInstruction", "Email addresses (one per line)")}
            </FormLabel>
            <FormControl
              as="textarea"
              rows={10}
              value={bulkEmails}
              onChange={onBulkEmailsChanged}
            />
          </FormGroup>

          <FormGroup>
            <Button type="submit" variant="primary" disabled={submitting}>
              {t("invite.sendBulkInvites", "Send bulk invites")}
            </Button>
          </FormGroup>
        </form>
      </Narrow>
    ) : undefined;
  }, [
    idPrefix,
    canBulkInvite,
    submitting,
    bulkEmails,
    bulkError,
    onBulkSubmit,
    onBulkEmailsChanged,
    t,
  ]);

  return (
    <div>
      {canDirectInvite ? (
        <div>
          <h1>{t("invite.title", "Send an invite")}</h1>

          <p>
            {t(
              "invite.instruction",
              `Invite someone to join this hunt. They'll get an email with
              instructions (even if they already have a Jolly Roger account)`,
            )}
          </p>

          <Narrow>
            {error ? (
              <Alert variant="danger">
                <p>{error.reason}</p>
              </Alert>
            ) : undefined}

            <form onSubmit={onSubmit}>
              <FormRow controlId={`${idPrefix}-email`}>
                <FormLabel>{t("common.email", "Email address")}</FormLabel>
                <div>
                  <FormControl
                    type="email"
                    value={email}
                    onChange={onEmailChanged}
                    disabled={submitting}
                  />
                </div>
              </FormRow>

              <FormRow>
                <span />
                <div>
                  <Button type="submit" variant="primary" disabled={submitting}>
                    {t("invite.sendInvite", "Send invite")}
                  </Button>
                </div>
              </FormRow>
            </form>
          </Narrow>
        </div>
      ) : undefined}
      {bulkInvite}
    </div>
  );
};

export default UserInvitePage;
