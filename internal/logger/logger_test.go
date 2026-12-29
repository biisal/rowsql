package logger

import (
	"os"
	"path/filepath"
	"testing"
)

func TestSetupFileCreatesMissingDirectoryWithoutPrompting(t *testing.T) {
	mu.Lock()
	origFile := file
	origNoColor := noColor
	mu.Unlock()

	t.Cleanup(func() {
		mu.Lock()
		created := file
		file = origFile
		noColor = origNoColor
		mu.Unlock()
		if created != nil && created != origFile && created != os.Stdout {
			_ = created.Close()
		}
	})

	logPath := filepath.Join(t.TempDir(), "nested", "dir", "rowsql.log")
	if err := SetupFile(logPath); err != nil {
		t.Fatalf("SetupFile returned error: %v", err)
	}

	info, err := os.Stat(logPath)
	if err != nil {
		t.Fatalf("expected log file to exist: %v", err)
	}
	if perm := info.Mode().Perm(); perm != logFilePermission {
		t.Fatalf("log file permissions = %o, want %o", perm, logFilePermission)
	}
}
