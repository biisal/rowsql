import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useParams,
} from "react-router-dom";
import "@/index.css";

import {
  MutationCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { toast } from "sonner";
import type { ErrorModel } from "@/client";
import { ThemeProvider } from "@/components/theme-provider";
import { Layout } from "@/components/layout/Layout";
import { Docs } from "@/pages/Docs";
import { Editor } from "@/pages/Editor";
import { History } from "@/pages/History";
import { Home } from "@/pages/Home";
import { NotFound } from "@/pages/NotFound";
import { Settings } from "@/pages/Settings";
import { TableForm } from "@/pages/TableForm";
import { TablePage } from "@/pages/TableRows";
import { installSessionToken } from "@/lib/session-token";

installSessionToken();

const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      if (mutation.options.meta?.suppressErrorToast === true) return;
      const err = error as unknown as ErrorModel;
      toast.error(
        err.errors?.[0]?.message || err.detail || "An unknown error occurred",
      );
    },
  }),
});

// eslint-disable-next-line react-refresh/only-export-components
function RedirectToTable() {
  const { tableName } = useParams<{ tableName: string }>();
  return (
    <Navigate
      to={tableName ? `/tables/${encodeURIComponent(tableName)}` : "/"}
      replace
    />
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider defaultTheme="system" storageKey="rowsql-theme">
      <QueryClientProvider client={queryClient}>
        <BrowserRouter basename="/">
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<Home />} />
              <Route path="/editor" element={<Editor />} />
              <Route path="/new-table" element={<TableForm />} />
              <Route path="/tables/:tableName" element={<TablePage />} />
              <Route
                path="/tables/:tableName/edit"
                element={<RedirectToTable />}
              />
              <Route
                path="/tables/:tableName/rows/*"
                element={<RedirectToTable />}
              />
              <Route path="/history" element={<History />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/docs" element={<Docs />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
);
