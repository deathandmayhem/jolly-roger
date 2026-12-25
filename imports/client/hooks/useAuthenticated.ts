import { Meteor } from "meteor/meteor";
import { useTracker } from "meteor/react-meteor-data";
import { useEffect, useState } from "react";

const useAuthenticated = () => {
  const { loggingIn, loggedIn } = useTracker(() => {
    return {
      loggingIn: Meteor.loggingIn(),
      loggedIn: !!Meteor.userId(),
    };
  }, []);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check if we're done logging in
    if (loading && !loggingIn) {
      setLoading(false);
    }
  }, [loading, loggingIn]);

  return [loading, loggedIn];
};

export default useAuthenticated;
