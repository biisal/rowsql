package configs

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"testing"

	"github.com/biisal/rowsql/internal/apperr"
)

func writeTestConfigFile(t testing.TB, path string, content string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o750); err != nil {
		t.Fatalf("failed to create temp dir: %v", err)
	}
	if err := os.WriteFile(path, []byte(content), 0o600); err != nil {
		t.Fatalf("failed to write temp config: %v", err)
	}
}

func assertErrorIs(t testing.TB, err, want error) {
	t.Helper()
	if want == nil {
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		return
	}
	if !errors.Is(err, want) {
		t.Fatalf("expected error %v, got %v", want, err)
	}
}

func TestOpenStoreCreatesDefaultFile(t *testing.T) {
	t.Parallel()
	configPath := filepath.Join(t.TempDir(), "nested", "config.json")

	store, err := OpenStore(configPath)
	assertErrorIs(t, err, nil)

	info, err := os.Stat(configPath)
	assertErrorIs(t, err, nil)
	if perm := info.Mode().Perm(); perm != 0o600 {
		t.Fatalf("config permissions = %o, want 600", perm)
	}

	raw, err := os.ReadFile(configPath)
	assertErrorIs(t, err, nil)
	var parsed map[string]any
	if err := json.Unmarshal(raw, &parsed); err != nil {
		t.Fatalf("created config is not valid json: %v", err)
	}
	if _, ok := parsed["disable_auto_update"]; ok {
		t.Fatalf("did not expect disable_auto_update in default config: %#v", parsed)
	}
	conns, ok := parsed["connections"].([]any)
	if !ok || len(conns) != 0 {
		t.Fatalf("expected empty connections array, got %#v", parsed["connections"])
	}

	cfg, err := store.Load()
	assertErrorIs(t, err, nil)
	if cfg.Host != DefaultHost || cfg.Port != DefaultPort || cfg.Env != EnvProduction {
		t.Fatalf("unexpected defaults: %+v", cfg)
	}
	if cfg.MaxItemsPerPage != MaxItemsPerPage || cfg.MinItemsPerPage != MinItemsPerPage {
		t.Fatalf("unexpected pagination defaults: %+v", cfg)
	}
	if len(cfg.Connections) != 0 {
		t.Fatalf("expected 0 connections, got %d", len(cfg.Connections))
	}
}

func TestOpenStoreRejectsMalformedAndInvalidConfig(t *testing.T) {
	t.Parallel()
	tests := []struct {
		name    string
		content string
		wantErr error
	}{
		{
			name:    "invalid json",
			content: `{invalid json}`,
			wantErr: apperr.ErrorInvalidJSONFile,
		},
		{
			name:    "empty db_string",
			content: `{"connections":[{"id":"c1","name":"Bad","db_string":"   "}]}`,
			wantErr: apperr.ErrorInvalidConnection,
		},
		{
			name: "duplicate connection id",
			content: `{"connections":[
				{"id":"dup","name":"One","db_string":"a.db"},
				{"id":"dup","name":"Two","db_string":"b.db"}
			]}`,
			wantErr: apperr.ErrorInvalidConnection,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			path := filepath.Join(t.TempDir(), "config.json")
			writeTestConfigFile(t, path, tt.content)
			store, err := OpenStore(path)
			assertErrorIs(t, err, nil)
			_, err = store.Load()
			assertErrorIs(t, err, tt.wantErr)
		})
	}
}

func TestStoreBackupAndReset(t *testing.T) {
	t.Parallel()
	path := filepath.Join(t.TempDir(), "config.json")
	brokenRaw := `{"connections":[{"id":"c1","name":"Broken","db_string":""}]}`
	writeTestConfigFile(t, path, brokenRaw)

	store, err := OpenStore(path)
	assertErrorIs(t, err, nil)

	backup1, err := store.BackupAndReset()
	assertErrorIs(t, err, nil)
	if backup1 == "" || !strings.Contains(filepath.Base(backup1), "config.backup-") {
		t.Fatalf("unexpected backup1 path: %q", backup1)
	}
	backupRaw, err := os.ReadFile(backup1)
	assertErrorIs(t, err, nil)
	if string(backupRaw) != brokenRaw {
		t.Fatalf("backup1 contents = %q, want %q", string(backupRaw), brokenRaw)
	}
	info, err := os.Stat(backup1)
	assertErrorIs(t, err, nil)
	if perm := info.Mode().Perm(); perm != 0o600 {
		t.Fatalf("backup1 perm = %o, want 600", perm)
	}

	cfg, err := store.Load()
	assertErrorIs(t, err, nil)
	if len(cfg.Connections) != 0 {
		t.Fatalf("expected reset config to have 0 connections, got %+v", cfg.Connections)
	}
	newInfo, err := os.Stat(path)
	assertErrorIs(t, err, nil)
	if perm := newInfo.Mode().Perm(); perm != 0o600 {
		t.Fatalf("reset config perm = %o, want 600", perm)
	}

	// Second reset must create a distinct backup path instead of overwriting backup1.
	backup2, err := store.BackupAndReset()
	assertErrorIs(t, err, nil)
	if backup2 == backup1 {
		t.Fatalf("expected distinct backup paths, both were %q", backup1)
	}
	if _, err := os.Stat(backup1); err != nil {
		t.Fatalf("expected backup1 to remain on disk: %v", err)
	}
	if _, err := os.Stat(backup2); err != nil {
		t.Fatalf("expected backup2 to exist on disk: %v", err)
	}
}

func TestStoreBackupAndResetWhenFileAndDirMissing(t *testing.T) {
	t.Parallel()
	dir := filepath.Join(t.TempDir(), "nested-rowsql")
	path := filepath.Join(dir, "config.json")
	store, err := OpenStore(path)
	assertErrorIs(t, err, nil)

	if err := os.RemoveAll(dir); err != nil {
		t.Fatal(err)
	}

	backupPath, err := store.BackupAndReset()
	assertErrorIs(t, err, nil)
	if backupPath != "" {
		t.Fatalf("expected empty backupPath when file missing, got %q", backupPath)
	}

	info, err := os.Stat(path)
	assertErrorIs(t, err, nil)
	if perm := info.Mode().Perm(); perm != 0o600 {
		t.Fatalf("recreated config perm = %o, want 600", perm)
	}
	cfg, err := store.Load()
	assertErrorIs(t, err, nil)
	if len(cfg.Connections) != 0 {
		t.Fatalf("expected 0 connections, got %+v", cfg.Connections)
	}
}

func TestStoreAppliesDefaultsAndNormalizesHandEditedConnections(t *testing.T) {
	t.Parallel()
	path := filepath.Join(t.TempDir(), "config.json")
	writeTestConfigFile(t, path, `{"connections":[
		{"db_string":"first.db","default":true},
		{"db_string":"second.db","default":true}
	]}`)

	store, err := OpenStore(path)
	assertErrorIs(t, err, nil)

	cfg, err := store.Load()
	assertErrorIs(t, err, nil)
	if cfg.Host != DefaultHost || cfg.Port != DefaultPort {
		t.Fatalf("host/port = %s:%d, want %s:%d", cfg.Host, cfg.Port, DefaultHost, DefaultPort)
	}
	if cfg.MaxItemsPerPage != MaxItemsPerPage || cfg.MinItemsPerPage != MinItemsPerPage {
		t.Fatalf("pagination defaults not applied: %+v", cfg)
	}
	if len(cfg.Connections) != 2 {
		t.Fatalf("connections len = %d, want 2", len(cfg.Connections))
	}
	if cfg.Connections[0].ID != "conn-1" || cfg.Connections[1].ID != "conn-2" {
		t.Fatalf("unexpected fallback IDs: %+v", cfg.Connections)
	}
	if !cfg.Connections[0].Default || cfg.Connections[1].Default {
		t.Fatalf("expected only first default to remain true: %+v", cfg.Connections)
	}
}

func TestStoreConnectionCRUDAndSingleDefault(t *testing.T) {
	t.Parallel()
	path := filepath.Join(t.TempDir(), "config.json")
	store, err := OpenStore(path)
	assertErrorIs(t, err, nil)

	if _, err := store.AddConnection("", "a.db", false); !errors.Is(err, apperr.ErrorInvalidConnection) {
		t.Fatalf("expected ErrorInvalidConnection for empty name, got %v", err)
	}
	if _, err := store.AddConnection("A", "  ", false); !errors.Is(err, apperr.ErrorInvalidConnection) {
		t.Fatalf("expected ErrorInvalidConnection for empty db_string, got %v", err)
	}

	first, err := store.AddConnection("  Local One  ", "  one.db  ", true)
	assertErrorIs(t, err, nil)
	if first.Name != "Local One" || first.DBString != "one.db" || !first.Default || first.ID == "" {
		t.Fatalf("unexpected first connection: %+v", first)
	}

	second, err := store.AddConnection("Local Two", "two.db", true)
	assertErrorIs(t, err, nil)

	cfg, err := store.Load()
	assertErrorIs(t, err, nil)
	if len(cfg.Connections) != 2 {
		t.Fatalf("expected 2 connections, got %d", len(cfg.Connections))
	}
	if cfg.Connections[0].Default || !cfg.Connections[1].Default {
		t.Fatalf("expected only second connection to be default: %+v", cfg.Connections)
	}

	if _, err := store.UpdateConnection(
		"missing",
		"X",
		"x.db",
		false,
	); !errors.Is(
		err,
		apperr.ErrorConnectionNotFound,
	) {
		t.Fatalf("expected ErrorConnectionNotFound on update, got %v", err)
	}

	updated, err := store.UpdateConnection(first.ID, "Local One Renamed", "one-v2.db", true)
	assertErrorIs(t, err, nil)
	if updated.ID != first.ID ||
		updated.Name != "Local One Renamed" ||
		updated.DBString != "one-v2.db" ||
		!updated.Default {
		t.Fatalf("unexpected updated connection: %+v", updated)
	}

	reloaded, err := OpenStore(path)
	assertErrorIs(t, err, nil)
	cfg, err = reloaded.Load()
	assertErrorIs(t, err, nil)
	if !cfg.Connections[0].Default || cfg.Connections[1].Default {
		t.Fatalf("expected only first connection default after reload: %+v", cfg.Connections)
	}

	info, err := os.Stat(path)
	assertErrorIs(t, err, nil)
	if perm := info.Mode().Perm(); perm != 0o600 {
		t.Fatalf("config permissions after update = %o, want 600", perm)
	}

	if err := store.DeleteConnection("missing"); !errors.Is(err, apperr.ErrorConnectionNotFound) {
		t.Fatalf("expected ErrorConnectionNotFound on delete, got %v", err)
	}
	assertErrorIs(t, store.DeleteConnection(second.ID), nil)

	cfg, err = reloaded.Load()
	assertErrorIs(t, err, nil)
	if len(cfg.Connections) != 1 || cfg.Connections[0].ID != first.ID {
		t.Fatalf("unexpected connections after delete: %+v", cfg.Connections)
	}
}

func TestStoreConcurrentAddConnection(t *testing.T) {
	t.Parallel()
	path := filepath.Join(t.TempDir(), "config.json")
	store, err := OpenStore(path)
	assertErrorIs(t, err, nil)

	const workers = 16
	var wg sync.WaitGroup
	errCh := make(chan error, workers)
	idCh := make(chan string, workers)

	for i := range workers {
		wg.Add(1)
		go func(idx int) {
			defer wg.Done()
			conn, addErr := store.AddConnection("conn", "db.sqlite", idx%2 == 0)
			if addErr != nil {
				errCh <- addErr
				return
			}
			idCh <- conn.ID
		}(i)
	}
	wg.Wait()
	close(errCh)
	close(idCh)

	for addErr := range errCh {
		t.Fatalf("concurrent AddConnection failed: %v", addErr)
	}

	cfg, err := store.Load()
	assertErrorIs(t, err, nil)
	if len(cfg.Connections) != workers {
		t.Fatalf("saved connections = %d, want %d", len(cfg.Connections), workers)
	}

	defaults := 0
	for _, conn := range cfg.Connections {
		if conn.Default {
			defaults++
		}
	}
	if defaults > 1 {
		t.Fatalf("expected at most 1 default connection, got %d", defaults)
	}

	for id := range idCh {
		found := slices.ContainsFunc(cfg.Connections, func(c SavedConnection) bool {
			return c.ID == id
		})
		if !found {
			t.Fatalf("added connection id %q missing from config", id)
		}
	}
}

func TestStartupTarget(t *testing.T) {
	t.Parallel()
	tests := []struct {
		name   string
		conns  []SavedConnection
		wantID string
		wantOK bool
	}{
		{
			name:   "zero connections",
			conns:  nil,
			wantOK: false,
		},
		{
			name:   "single connection without default",
			conns:  []SavedConnection{{ID: "only", Name: "Only", DBString: "only.db"}},
			wantID: "only",
			wantOK: true,
		},
		{
			name: "multiple connections without default",
			conns: []SavedConnection{
				{ID: "first", Name: "First", DBString: "first.db"},
				{ID: "second", Name: "Second", DBString: "second.db"},
			},
			wantOK: false,
		},
		{
			name: "multiple connections with second marked default",
			conns: []SavedConnection{
				{ID: "first", Name: "First", DBString: "first.db"},
				{ID: "second", Name: "Second", DBString: "second.db", Default: true},
			},
			wantID: "second",
			wantOK: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			got, ok := StartupTarget(tt.conns)
			if ok != tt.wantOK {
				t.Fatalf("ok = %v, want %v", ok, tt.wantOK)
			}
			if !tt.wantOK {
				if got != nil {
					t.Fatalf("got = %+v, want nil", got)
				}
				return
			}
			if got == nil || got.ID != tt.wantID {
				t.Fatalf("got = %+v, want ID %q", got, tt.wantID)
			}
		})
	}
}
