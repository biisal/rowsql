import { useNavigate } from "react-router-dom";
import { WorkspaceToolbar } from "@/components/shell/WorkspaceToolbar";
import { StatusBar } from "@/components/shell/StatusBar";
import { Button } from "@/components/ui/button";

export function NotFound() {
  const navigate = useNavigate();

  return (
    <div className="@container/workspace flex min-h-dvh w-full min-w-0 flex-col">
      <WorkspaceToolbar
        left={<h1 className="m-0 font-semibold">Not Found</h1>}
      />

      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <span className="font-mono text-xl leading-6 font-semibold text-muted-foreground">
          404
        </span>
        <div className="flex flex-col gap-1">
          <h2 className="m-0 text-base font-semibold">Page not found</h2>
          <p className="m-0 max-w-[420px] leading-5 text-muted-foreground">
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
