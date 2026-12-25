import { useTracker } from "meteor/react-meteor-data";
import { useParams } from "react-router";
import Hunts from "../../lib/models/Hunts";
import InvitationCodes from "../../lib/models/InvitationCodes";
import MeteorUsers from "../../lib/models/MeteorUsers";
import {
  listAllRolesForHunt,
  userHasPermissionForAction,
  userMayUseDiscordBotAPIs,
} from "../../lib/permission_stubs";
import huntProfiles from "../../lib/publications/huntProfiles";
import huntRoles from "../../lib/publications/huntRoles";
import invitationCodesForHunt from "../../lib/publications/invitationCodesForHunt";
import { useMeteorUser } from "../hooks/useMeteorUser";
import useTypedSubscribe from "../hooks/useTypedSubscribe";
import ProfileList from "./ProfileList";

const HuntProfileListPage = () => {
  const huntId = useParams<"huntId">().huntId!;

  const profilesLoading = useTypedSubscribe(huntProfiles, { huntId });
  const userRolesLoading = useTypedSubscribe(huntRoles, { huntId });
  const invitationCodesLoading = useTypedSubscribe(invitationCodesForHunt, {
    huntId,
  });
  const loading =
    profilesLoading() || userRolesLoading() || invitationCodesLoading();

  const users = useTracker(
    () =>
      loading
        ? []
        : MeteorUsers.find(
            { hunts: huntId, displayName: { $ne: undefined } },
            { sort: { displayName: 1 } },
          ).fetch(),
    [huntId, loading],
  );

  const hunt = useTracker(() => Hunts.findOne(huntId), [huntId]);
  const user = useMeteorUser();
  const canInvite = userHasPermissionForAction(user, hunt, "inviteUsers");
  const canSyncDiscord = userMayUseDiscordBotAPIs(user);
  const canUpdateHuntInvitationCode = userHasPermissionForAction(
    user,
    hunt,
    "manageInvitationLink",
  );
  const roles = useTracker(
    () =>
      loading
        ? {}
        : Object.fromEntries(
            MeteorUsers.find({ hunts: huntId }).map((u) => [
              u._id,
              listAllRolesForHunt(u, hunt),
            ]),
          ),
    [huntId, hunt, loading],
  );
  const invitationCode = useTracker(
    () => InvitationCodes.findOne({ hunt: huntId })?.code,
    [huntId],
  );

  if (loading) {
    return <div>loading...</div>;
  }

  return (
    <ProfileList
      users={users}
      roles={roles}
      hunt={hunt}
      canInvite={canInvite}
      canSyncDiscord={canSyncDiscord}
      canUpdateHuntInvitationCode={canUpdateHuntInvitationCode}
      invitationCode={invitationCode}
    />
  );
};

export default HuntProfileListPage;
