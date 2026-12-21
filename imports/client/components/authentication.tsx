import { Meteor } from "meteor/meteor";
import { useTracker } from "meteor/react-meteor-data";
import type React from "react";
import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router";
import { MeteorUserProvider } from "../hooks/useMeteorUser";
import App from "./App";
import SplashPage from "./SplashPage";

export const useAuthenticated = () => {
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

export const AuthenticatedPage = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [loading, loggedIn] = useAuthenticated();
  const location = useLocation();

  if (loading) {
    return null;
  }

  if (!loggedIn) {
    const { pathname, search } = location;
    return <Navigate to="/login" state={{ pathname, search }} />;
  }

  return (
    <MeteorUserProvider>
      <App>{children}</App>
    </MeteorUserProvider>
  );
};

export const UnauthenticatedPage = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [loading, loggedIn] = useAuthenticated();
  const location = useLocation();

  if (loading) {
    return null;
  }

  if (loggedIn) {
    const { pathname = "/", search } = location.state ?? {};
    return <Navigate to={{ pathname, search }} />;
  }

  return <SplashPage>{children}</SplashPage>;
};
