import type React from "react";
import { Navigate, useLocation } from "react-router";
import useAuthenticated from "../hooks/useAuthenticated";
import { MeteorUserProvider } from "../hooks/useMeteorUser";
import App from "./App";

const AuthenticatedPage = ({ children }: { children: React.ReactNode }) => {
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

export default AuthenticatedPage;
