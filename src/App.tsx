import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { PartnerErrorBoundary } from "./components/partner/PartnerUi";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { AuthHandoffPage } from "./pages/AuthHandoffPage";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";
import { PartnerDashboardPage } from "./pages/PartnerDashboardPage";

export function App() {
  return (
    <PartnerErrorBoundary>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/auth/handoff" element={<AuthHandoffPage />} />
          <Route path="/dashboard" element={<PartnerDashboardPage />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </PartnerErrorBoundary>
  );
}
