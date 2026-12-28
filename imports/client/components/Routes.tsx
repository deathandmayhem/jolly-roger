import React, { Suspense, useEffect } from "react";
import type { RouteObject } from "react-router";
import { useRoutes } from "react-router";
import { ThemeProvider } from "styled-components";
import { useMediaQuery } from "usehooks-ts";
import { BreadcrumbsProvider } from "../hooks/breadcrumb";
import { useAppThemeState } from "../hooks/persisted-state";
import useDocumentTitle from "../hooks/useDocumentTitle";
import { darkTheme, lightTheme } from "../theme";
import AttentionReporter from "./AttentionReporter";
import { AuthenticatedRouteList } from "./AuthenticatedRoutes";
import EnrollForm from "./EnrollForm";
import FirstUserForm from "./FirstUserForm";
import ForgotPasswordForm from "./ForgotPasswordForm";
import JoinHunt from "./JoinHunt";
import Loading from "./Loading";
import LoginForm from "./LoginForm";
import PasswordResetForm from "./PasswordResetForm";
import RootRedirector from "./RootRedirector";
import UnauthenticatedPage from "./UnauthenticatedPage";
import VerifyEmailPage from "./VerifyEmailPage";

/* Unauthenticated routes - if user already logged in, get redirected to /hunts */
export const UnauthenticatedRouteList: RouteObject[] = [
  { path: "/login", element: <LoginForm /> },
  { path: "/forgot-password", element: <ForgotPasswordForm /> },
  { path: "/reset-password/:token", element: <PasswordResetForm /> },
  { path: "/enroll/:token", element: <EnrollForm /> },
  { path: "/create-first-user", element: <FirstUserForm /> },
].map((r) => {
  return Object.assign(r, {
    element: <UnauthenticatedPage>{r.element}</UnauthenticatedPage>,
  });
});

export const RouteList: RouteObject[] = [
  /* Index redirect */
  {
    path: "/",
    element: <RootRedirector />,
  },
  ...AuthenticatedRouteList,
  ...UnauthenticatedRouteList,
  // JoinHunt handles both authenticated and unauthenticated users.
  // Authenticated users are presented with a single button to join the hunt.
  // Unauthenticated users are presented with a login or account provisioning
  // flow that depends on the invitation code.
  { path: "/join/:invitationCode", element: <JoinHunt /> },
  { path: "/verify-email/:token", element: <VerifyEmailPage /> },
];

const Routes = React.memo(() => {
  useDocumentTitle("Jolly Roger");

  const routes = useRoutes(RouteList);
  const [appTheme] = useAppThemeState();
  const systemPrefersDark = useMediaQuery("(prefers-color-scheme: dark)");
  const effectiveTheme =
    appTheme === "auto" ? (systemPrefersDark ? "dark" : "light") : appTheme;
  const theme = effectiveTheme === "dark" ? darkTheme : lightTheme;

  useEffect(() => {
    const body = document.body;
    body.dataset.theme = effectiveTheme ?? "light";
    body.dataset.bsTheme = effectiveTheme ?? "light";
    return () => {
      delete body.dataset.theme;
      delete body.dataset.bsTheme;
    };
  }, [effectiveTheme]);

  return (
    <ThemeProvider theme={theme}>
      <BreadcrumbsProvider>
        <AttentionReporter>
          <Suspense fallback={<Loading />}>{routes}</Suspense>
        </AttentionReporter>
      </BreadcrumbsProvider>
    </ThemeProvider>
  );
});

export default Routes;
