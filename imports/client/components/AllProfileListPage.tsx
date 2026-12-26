import { useTracker } from "meteor/react-meteor-data";
import MeteorUsers from "../../lib/models/MeteorUsers";
import allProfiles from "../../lib/publications/allProfiles";
import useTypedSubscribe from "../hooks/useTypedSubscribe";
import ProfileList from "./ProfileList";

const AllProfileListPage = () => {
  const profilesLoading = useTypedSubscribe(allProfiles);
  const loading = profilesLoading();

  const users = useTracker(() => {
    return loading
      ? []
      : MeteorUsers.find(
          { displayName: { $ne: undefined } },
          { sort: { displayName: 1 } },
        ).fetch();
  }, [loading]);

  if (loading) {
    return <div>loading...</div>;
  }
  return <ProfileList users={users} />;
};

export default AllProfileListPage;
