package command

import (
	"io"
	"os"
	"strings"
	"testing"
)

type pipeResult struct {
	data []byte
	err  error
}

func runExecute(t *testing.T, ver string, args []string) (string, string, error) {
	t.Helper()

	origArgs := os.Args
	origStdout := os.Stdout
	origStderr := os.Stderr

	outR, outW, err := os.Pipe()
	if err != nil {
		t.Fatalf("failed to create stdout pipe: %v", err)
	}
	errR, errW, err := os.Pipe()
	if err != nil {
		if closeErr := outR.Close(); closeErr != nil {
			t.Errorf("failed to close stdout read pipe: %v", closeErr)
		}
		if closeErr := outW.Close(); closeErr != nil {
			t.Errorf("failed to close stdout write pipe: %v", closeErr)
		}
		t.Fatalf("failed to create stderr pipe: %v", err)
	}

	os.Args = append([]string{"rowsql"}, args...)
	os.Stdout = outW
	os.Stderr = errW
	t.Cleanup(func() {
		os.Args = origArgs
		os.Stdout = origStdout
		os.Stderr = origStderr
	})

	outCh := make(chan pipeResult, 1)
	go func() {
		data, readErr := io.ReadAll(outR)
		outCh <- pipeResult{data: data, err: readErr}
	}()
	errCh := make(chan pipeResult, 1)
	go func() {
		data, readErr := io.ReadAll(errR)
		errCh <- pipeResult{data: data, err: readErr}
	}()

	execErr := Execute(ver)

	os.Args = origArgs
	os.Stdout = origStdout
	os.Stderr = origStderr

	if closeErr := outW.Close(); closeErr != nil {
		t.Fatalf("failed to close stdout write pipe: %v", closeErr)
	}
	if closeErr := errW.Close(); closeErr != nil {
		t.Fatalf("failed to close stderr write pipe: %v", closeErr)
	}

	outRes := <-outCh
	errRes := <-errCh

	if closeErr := outR.Close(); closeErr != nil {
		t.Fatalf("failed to close stdout read pipe: %v", closeErr)
	}
	if closeErr := errR.Close(); closeErr != nil {
		t.Fatalf("failed to close stderr read pipe: %v", closeErr)
	}
	if outRes.err != nil {
		t.Fatalf("failed to read stdout pipe: %v", outRes.err)
	}
	if errRes.err != nil {
		t.Fatalf("failed to read stderr pipe: %v", errRes.err)
	}

	return string(outRes.data), string(errRes.data), execErr
}

func TestExecute(t *testing.T) {
	tests := []struct {
		name           string
		ver            string
		args           []string
		wantStdout     string
		wantStdoutSubs []string
		wantErr        bool
	}{
		{
			name:       "short version flag",
			ver:        "1.2.3",
			args:       []string{"-v"},
			wantStdout: "rowsql version 1.2.3\n",
		},
		{
			name:       "long version flag",
			ver:        "1.2.3",
			args:       []string{"--version"},
			wantStdout: "rowsql version 1.2.3\n",
		},
		{
			name:       "version subcommand",
			ver:        "1.2.3",
			args:       []string{"version"},
			wantStdout: "rowsql version 1.2.3\n",
		},
		{
			name:       "empty version defaults to dev",
			ver:        "",
			args:       []string{"-v"},
			wantStdout: "rowsql version dev\n",
		},
		{
			name: "help output",
			ver:  "1.2.3",
			args: []string{"--help"},
			wantStdoutSubs: []string{
				"-c, --config",
				"-e, --env",
				"-d, --dev",
				"--host",
				"--port",
				"-v, --version",
				"version",
			},
		},
		{
			name:    "both config and env rejected",
			ver:     "1.2.3",
			args:    []string{"--config", "a.json", "--env", "b.json"},
			wantErr: true,
		},
		{
			name:    "unknown flag",
			ver:     "1.2.3",
			args:    []string{"--unknown"},
			wantErr: true,
		},
		{
			name:    "unexpected positional arg",
			ver:     "1.2.3",
			args:    []string{"unexpected-arg"},
			wantErr: true,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			stdout, _, err := runExecute(t, tc.ver, tc.args)
			if tc.wantErr {
				if err == nil {
					t.Fatalf("expected error for args %v, got nil", tc.args)
				}
				return
			}
			if err != nil {
				t.Fatalf("unexpected error for args %v: %v", tc.args, err)
			}
			if tc.wantStdout != "" && stdout != tc.wantStdout {
				t.Fatalf("stdout = %q, want %q", stdout, tc.wantStdout)
			}
			for _, sub := range tc.wantStdoutSubs {
				if !strings.Contains(stdout, sub) {
					t.Fatalf("stdout %q does not contain %q", stdout, sub)
				}
			}
		})
	}
}
