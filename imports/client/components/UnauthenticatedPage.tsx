import type React from "react";
import { Navigate, useLocation } from "react-router";
import useAuthenticated from "../hooks/useAuthenticated";
import SplashPage from "./SplashPage";

const UnauthenticatedPage = ({ children }: { children: React.ReactNode }) => {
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

export default UnauthenticatedPage;
