import { useTracker } from "meteor/react-meteor-data";
import { Navigate, useParams } from "react-router";
import APIKeys from "../../lib/models/APIKeys";
import MeteorUsers from "../../lib/models/MeteorUsers";
import apiKeysForSelf from "../../lib/publications/apiKeysForSelf";
import profile from "../../lib/publications/profile";
import { useBreadcrumb } from "../hooks/breadcrumb";
import { useMeteorUserId } from "../hooks/useMeteorUser";
import useTypedSubscribe from "../hooks/useTypedSubscribe";
import OthersProfilePage from "./OthersProfilePage";
import OwnProfilePage from "./OwnProfilePage";

const ResolvedProfilePage = ({
  userId,
  isSelf,
}: {
  userId: string;
  isSelf: boolean;
}) => {
  const huntId = useParams<"huntId">().huntId;

  const profileLoading = useTypedSubscribe(profile, { userId });
  const apiKeysLoading = useTypedSubscribe(apiKeysForSelf);
  const loading = profileLoading() || apiKeysLoading();

  const apiKeys = useTracker(() => {
    return isSelf && !loading
      ? APIKeys.find({ user: userId }, { sort: { createdAt: 1 } }).fetch()
      : undefined;
  }, [isSelf, loading, userId]);

  const user = useTracker(() => {
    return loading ? undefined : MeteorUsers.findOne(userId);
  }, [userId, loading]);

  useBreadcrumb({
    title: loading ? "loading..." : (user?.displayName ?? "Profile settings"),
    path: huntId ? `/hunts/${huntId}/hunters/${userId}` : `/users/${userId}`,
  });

  if (loading) {
    return <div>loading...</div>;
  } else if (!user) {
    return <div>{`No user ${userId} found.`}</div>;
  } else if (isSelf) {
    return <OwnProfilePage initialUser={user} apiKeys={apiKeys} />;
  }

  return <OthersProfilePage user={user} />;
};

const ProfilePage = () => {
  const userId = useParams<"userId">().userId!;
  const selfUserId = useMeteorUserId();

  if (userId === "me") {
    return <Navigate to={`/users/${selfUserId}`} replace />;
  }

  return <ResolvedProfilePage userId={userId} isSelf={userId === selfUserId} />;
};

export default ProfilePage;
