import { useNavigate } from "react-router-dom";
import { WorkspaceToolbar } from "@/components/shell/WorkspaceToolbar";
import { StatusBar } from "@/components/shell/StatusBar";
import { Button } from "@/components/ui/button";

export function NotFound() {
  const navigate = useNavigate();

  return (
    <div className="@container/workspace flex h-full w-full flex-col overflow-hidden">
      <WorkspaceToolbar
        left={
          <h1 className="m-0 text-[13px] leading-4 font-semibold text-ink">
            Not Found
          </h1>
        }
      />

      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <span className="font-mono text-[20px] leading-6 font-semibold text-ink-3">
          404
        </span>
        <div className="flex flex-col gap-1">
          <h2 className="m-0 text-[15px] leading-5 font-semibold text-ink">
            Page not found
          </h2>
          <p className="m-0 max-w-[420px] text-[13px] leading-5 text-ink-2">
            The requested route does not exist.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <Button variant="secondary" onClick={() => navigate(-1)}>
            Go Back
          </Button>
          <Button onClick={() => navigate("/")}>Go to Overview</Button>
        </div>
      </div>

      <StatusBar left={<span>404</span>} />
    </div>
  );
}
