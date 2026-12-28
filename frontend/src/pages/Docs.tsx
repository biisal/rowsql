import { useNavigate } from "react-router-dom";
import { BookOpen } from "lucide-react";
import { WorkspaceToolbar } from "@/components/shell/WorkspaceToolbar";
import { StatusBar } from "@/components/shell/StatusBar";
import { Button } from "@/components/ui/button";

export function Docs() {
  const navigate = useNavigate();

  return (
    <div className="@container/workspace flex h-full w-full flex-col overflow-hidden">
      <WorkspaceToolbar
        left={
          <h1 className="m-0 text-[13px] leading-4 font-semibold text-ink">
            Documentation
          </h1>
        }
        right={
          <Button variant="secondary" onClick={() => navigate("/")}>
            <span className="hidden sm:inline">Back to </span>Overview
          </Button>
        }
      />

      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <BookOpen className="h-8 w-8 text-ink-3" strokeWidth={1.35} />
        <div className="flex flex-col gap-1">
          <h2 className="m-0 text-[15px] leading-5 font-semibold text-ink">
            Documentation is in progress
          </h2>
          <p className="m-0 max-w-[460px] text-[13px] leading-5 text-ink-2">
            Use the Overview, Table Explorer, SQL Editor, and History views to
            manage your database.
          </p>
        </div>
      </div>

      <StatusBar left={<span>Documentation</span>} />
    </div>
  );
}
