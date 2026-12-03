import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "./components/AppLayout";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { AuthProvider } from "./features/auth/AuthContext";
import { UsersAdminPage } from "./features/auth/UsersAdminPage";
import { CaseDetailPage } from "./features/cases/CaseDetailPage";
import { CasesListPage } from "./features/cases/CasesListPage";
import { CreateCasePage } from "./features/cases/CreateCasePage";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { DocumentDetailPage } from "./features/documents/DocumentDetailPage";
import { LandingPage } from "./features/landing/LandingPage";
import { WorkflowReportPage } from "./features/reports/WorkflowReportPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage section="home" />} />
            <Route path="/features" element={<LandingPage section="features" />} />
            <Route path="/how-it-works" element={<LandingPage section="how-it-works" />} />
            <Route path="/login" element={<LandingPage defaultAuthMode="login" />} />
            <Route path="/register" element={<LandingPage defaultAuthMode="register" />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/cases" element={<CasesListPage />} />
                <Route path="/cases/new" element={<CreateCasePage />} />
                <Route path="/cases/:caseId" element={<CaseDetailPage />} />
                <Route
                  path="/cases/:caseId/workflows/:workflowId/report"
                  element={<WorkflowReportPage />}
                />
                <Route path="/documents/:documentId" element={<DocumentDetailPage />} />
                <Route path="/users" element={<UsersAdminPage />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
