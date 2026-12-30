import { lazy, Suspense } from "react";
import { Routes, Route } from "react-router-dom";
import LandingPage from "./pages/LandingPage";
import NotFoundPage from "./pages/NotFoundPage";
import ProtectedRoute from "./components/app/ProtectedRoute";
import SeoManager from "./components/app/SeoManager";
import { useAuth } from "./context/AuthContext";

// Downloaded only when needed, so landing page visitors don't wait for them.
const SignInPage = lazy(() => import("./pages/auth/SignInPage"));
const SignUpPage = lazy(() => import("./pages/auth/SignUpPage"));
const VerifyEmailPage = lazy(() => import("./pages/auth/VerifyEmailPage"));
const DashboardRoutes = lazy(() => import("./pages/dashboard/DashboardRoutes"));
const SessionExpiredModal = lazy(
  () => import("./components/app/SessionExpiredModal"),
);

export default function App() {
  const { sessionExpired } = useAuth();

  return (
    <>
      <SeoManager />

      {sessionExpired && (
        <Suspense fallback={null}>
          <SessionExpiredModal />
        </Suspense>
      )}

      <Suspense
        fallback={
          <div className="min-h-screen bg-background" aria-hidden="true" />
        }
      >
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/signin" element={<SignInPage />} />
          <Route path="/signup" element={<SignUpPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />

          <Route
            path="/dashboard/*"
            element={
              <ProtectedRoute>
                <DashboardRoutes />
              </ProtectedRoute>
            }
          />

          {/* Catch-all: unknown paths get a real 404 page instead of a blank
              screen. SPA fallback (wrangler.jsonc) stays enabled so hard
              refreshes on /dashboard still work. */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </>
  );
}
