package server

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/biisal/rowsql/internal/logger"
)

func setupTestLogFile(t *testing.T) string {
	t.Helper()
	logPath := filepath.Join(t.TempDir(), "rowsql.log")
	if err := logger.SetupFile(logPath, true); err != nil {
		t.Fatalf("SetupFile failed: %v", err)
	}
	t.Cleanup(func() {
		logger.Close()
		logger.SetNoColor(false)
	})
	return logPath
}

func readTestLogFile(t *testing.T, logPath string) string {
	t.Helper()
	data, err := os.ReadFile(logPath)
	if err != nil {
		t.Fatalf("failed to read log file: %v", err)
	}
	return string(data)
}

func TestShouldSkipAutoUpdate(t *testing.T) {
	tests := []struct {
		version string
		want    bool
	}{
		{version: "", want: true},
		{version: "dev", want: true},
		{version: "latest", want: true},
		{version: "0.1.12", want: false},
		{version: "v1.2.3", want: false},
	}

	for _, tc := range tests {
		if got := shouldSkipAutoUpdate(tc.version); got != tc.want {
			t.Errorf("shouldSkipAutoUpdate(%q) = %v, want %v", tc.version, got, tc.want)
		}
	}
}

func TestRunAutoUpdateSkipsDevVersions(t *testing.T) {
	orig := selfUpdateFunc
	called := false
	selfUpdateFunc = func(_ context.Context, _ string) (updateResult, error) {
		called = true
		return updateResult{}, nil
	}
	t.Cleanup(func() { selfUpdateFunc = orig })

	for _, ver := range []string{"", "dev", "latest"} {
		runAutoUpdate(context.Background(), ver)
	}
	if called {
		t.Fatal("expected selfUpdateFunc not to be called for dev builds")
	}
}

func TestRunAutoUpdateLogsRestartNoticeWhenUpdated(t *testing.T) {
	logPath := setupTestLogFile(t)

	orig := selfUpdateFunc
	selfUpdateFunc = func(_ context.Context, currentVersion string) (updateResult, error) {
		if currentVersion != "0.1.12" {
			t.Fatalf("currentVersion = %q, want %q", currentVersion, "0.1.12")
		}
		return updateResult{version: "0.1.13", updated: true}, nil
	}
	t.Cleanup(func() { selfUpdateFunc = orig })

	runAutoUpdate(context.Background(), "0.1.12")

	content := readTestLogFile(t, logPath)
	if !strings.Contains(content, "Updated to version 0.1.13. Restart rowsql to use the new version") {
		t.Fatalf("expected restart notice in log, got %q", content)
	}
}

func TestRunAutoUpdateSilentWhenAlreadyLatest(t *testing.T) {
	logPath := setupTestLogFile(t)

	orig := selfUpdateFunc
	selfUpdateFunc = func(_ context.Context, currentVersion string) (updateResult, error) {
		return updateResult{version: currentVersion, updated: false}, nil
	}
	t.Cleanup(func() { selfUpdateFunc = orig })

	runAutoUpdate(context.Background(), "0.1.12")

	if content := readTestLogFile(t, logPath); content != "" {
		t.Fatalf("expected empty log when already up to date, got %q", content)
	}
}

func TestRunAutoUpdateLogsErrorToFile(t *testing.T) {
	logPath := setupTestLogFile(t)

	orig := selfUpdateFunc
	selfUpdateFunc = func(_ context.Context, _ string) (updateResult, error) {
		return updateResult{}, errors.New("network unreachable")
	}
	t.Cleanup(func() { selfUpdateFunc = orig })

	runAutoUpdate(context.Background(), "0.1.12")

	content := readTestLogFile(t, logPath)
	if !strings.Contains(content, "Error while updating: network unreachable") {
		t.Fatalf("expected update error in log, got %q", content)
	}
}

func TestRunAutoUpdateIgnoresShutdownCancellation(t *testing.T) {
	logPath := setupTestLogFile(t)

	orig := selfUpdateFunc
	selfUpdateFunc = func(ctx context.Context, _ string) (updateResult, error) {
		return updateResult{}, ctx.Err()
	}
	t.Cleanup(func() { selfUpdateFunc = orig })

	ctx, cancel := context.WithCancel(context.Background())
	cancel()

	runAutoUpdate(ctx, "0.1.12")

	if content := readTestLogFile(t, logPath); content != "" {
		t.Fatalf("expected no error logged on shutdown cancellation, got %q", content)
	}
}
