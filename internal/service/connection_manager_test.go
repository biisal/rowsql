package service

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"testing"

	"github.com/biisal/rowsql/configs"
	"github.com/biisal/rowsql/internal/apperr"
	"github.com/jmoiron/sqlx"
)

func createSQLiteDBWithTable(t *testing.T, path, tableName string) {
	t.Helper()
	db, err := sqlx.ConnectContext(t.Context(), string(configs.DriverSQLite), path)
	if err != nil {
		t.Fatalf("failed to open sqlite db %s: %v", path, err)
	}
	defer func() {
		if closeErr := db.Close(); closeErr != nil {
			t.Errorf("failed to close sqlite db %s: %v", path, closeErr)
		}
	}()
	if _, err := db.ExecContext(t.Context(), "CREATE TABLE "+tableName+" (id INTEGER PRIMARY KEY)"); err != nil {
		t.Fatalf("failed to create table %s: %v", tableName, err)
	}
}

func newTestManager(t *testing.T) (*ConnectionManager, *configs.Store) {
	t.Helper()
	store, err := configs.OpenStore(filepath.Join(t.TempDir(), "config.json"))
	if err != nil {
		t.Fatalf("failed to open store: %v", err)
	}
	mgr := NewConnectionManager(store, 10)
	t.Cleanup(func() {
		_ = mgr.Close()
	})
	return mgr, store
}

func TestConnectionManagerDisconnectedReturnsError(t *testing.T) {
	t.Parallel()
	mgr, _ := newTestManager(t)

	if _, err := mgr.ListTables(t.Context()); !errors.Is(err, apperr.ErrorNoActiveConnection) {
		t.Fatalf("ListTables err = %v, want ErrorNoActiveConnection", err)
	}
	if err := mgr.CheckTableExists(t.Context(), "users"); !errors.Is(err, apperr.ErrorNoActiveConnection) {
		t.Fatalf("CheckTableExists err = %v, want ErrorNoActiveConnection", err)
	}
	if _, err := mgr.GetTableFormDataTypes(); !errors.Is(err, apperr.ErrorNoActiveConnection) {
		t.Fatalf("GetTableFormDataTypes err = %v, want ErrorNoActiveConnection", err)
	}
	if _, err := mgr.RunSQLQuery(t.Context(), "SELECT 1"); !errors.Is(err, apperr.ErrorNoActiveConnection) {
		t.Fatalf("RunSQLQuery err = %v, want ErrorNoActiveConnection", err)
	}
}

func TestConnectionManagerConnectStartupRules(t *testing.T) {
	t.Parallel()

	t.Run("zero connections stays disconnected without startup error", func(t *testing.T) {
		t.Parallel()
		mgr, _ := newTestManager(t)
		mgr.ConnectStartup(t.Context())

		snap, err := mgr.Snapshot()
		if err != nil {
			t.Fatal(err)
		}
		if snap.Status != ConnectionStatusDisconnected || snap.StartupError != nil {
			t.Fatalf("unexpected snapshot: %+v", snap)
		}
	})

	t.Run("single connection auto-connects", func(t *testing.T) {
		t.Parallel()
		mgr, _ := newTestManager(t)
		dbPath := filepath.Join(t.TempDir(), "only.db")
		createSQLiteDBWithTable(t, dbPath, "alpha")
		created, err := mgr.AddConnection("Only", dbPath, false)
		if err != nil {
			t.Fatal(err)
		}

		mgr.ConnectStartup(t.Context())
		snap, err := mgr.Snapshot()
		if err != nil {
			t.Fatal(err)
		}
		if snap.Status != ConnectionStatusConnected || snap.ActiveConnection == nil ||
			snap.ActiveConnection.ID != created.ID {
			t.Fatalf("unexpected snapshot: %+v", snap)
		}
	})

	t.Run("multiple connections without default stays disconnected", func(t *testing.T) {
		t.Parallel()
		mgr, _ := newTestManager(t)
		db1 := filepath.Join(t.TempDir(), "one.db")
		db2 := filepath.Join(t.TempDir(), "two.db")
		createSQLiteDBWithTable(t, db1, "alpha")
		createSQLiteDBWithTable(t, db2, "beta")
		if _, err := mgr.AddConnection("One", db1, false); err != nil {
			t.Fatal(err)
		}
		if _, err := mgr.AddConnection("Two", db2, false); err != nil {
			t.Fatal(err)
		}

		mgr.ConnectStartup(t.Context())
		snap, err := mgr.Snapshot()
		if err != nil {
			t.Fatal(err)
		}
		if snap.Status != ConnectionStatusDisconnected || snap.StartupError != nil {
			t.Fatalf("unexpected snapshot: %+v", snap)
		}
	})

	t.Run("default connection auto-connects", func(t *testing.T) {
		t.Parallel()
		mgr, _ := newTestManager(t)
		db1 := filepath.Join(t.TempDir(), "one.db")
		db2 := filepath.Join(t.TempDir(), "two.db")
		createSQLiteDBWithTable(t, db1, "alpha")
		createSQLiteDBWithTable(t, db2, "beta")
		if _, err := mgr.AddConnection("One", db1, false); err != nil {
			t.Fatal(err)
		}
		second, err := mgr.AddConnection("Two", db2, true)
		if err != nil {
			t.Fatal(err)
		}

		mgr.ConnectStartup(t.Context())
		snap, err := mgr.Snapshot()
		if err != nil {
			t.Fatal(err)
		}
		if snap.Status != ConnectionStatusConnected || snap.ActiveConnection == nil ||
			snap.ActiveConnection.ID != second.ID {
			t.Fatalf("unexpected snapshot: %+v", snap)
		}
	})

	t.Run("failed default falls back to disconnected with startup error", func(t *testing.T) {
		t.Parallel()
		mgr, _ := newTestManager(t)
		bad, err := mgr.AddConnection("Broken PG", "postgres://127.0.0.1:1/nope?sslmode=disable", true)
		if err != nil {
			t.Fatal(err)
		}

		mgr.ConnectStartup(t.Context())
		snap, err := mgr.Snapshot()
		if err != nil {
			t.Fatal(err)
		}
		if snap.Status != ConnectionStatusDisconnected {
			t.Fatalf("status = %s, want disconnected", snap.Status)
		}
		if snap.StartupError == nil || snap.StartupError.ConnectionID != bad.ID {
			t.Fatalf("expected startup error for %s, got %+v", bad.ID, snap.StartupError)
		}

		goodDB := filepath.Join(t.TempDir(), "fixed.db")
		createSQLiteDBWithTable(t, goodDB, "fixed")
		if _, err := mgr.UpdateConnection(bad.ID, "Fixed SQLite", goodDB, true); err != nil {
			t.Fatal(err)
		}
		snap, err = mgr.Snapshot()
		if err != nil {
			t.Fatal(err)
		}
		if snap.StartupError != nil {
			t.Fatalf("expected startup error to clear after update, got %+v", snap.StartupError)
		}
	})
}

func TestConnectionManagerSwitchAndPreserveRawDBString(t *testing.T) {
	t.Parallel()
	mgr, store := newTestManager(t)
	dir := t.TempDir()
	db1Path := filepath.Join(dir, "one.db")
	db2Path := filepath.Join(dir, "two.db")
	createSQLiteDBWithTable(t, db1Path, "alpha")
	createSQLiteDBWithTable(t, db2Path, "beta")

	raw1 := "sqlite://" + db1Path
	raw2 := "sqlite://" + db2Path
	conn1, err := mgr.AddConnection("One", raw1, false)
	if err != nil {
		t.Fatal(err)
	}
	conn2, err := mgr.AddConnection("Two", raw2, false)
	if err != nil {
		t.Fatal(err)
	}

	if _, err := mgr.Connect(t.Context(), conn1.ID); err != nil {
		t.Fatal(err)
	}
	tables, err := mgr.ListTables(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	if len(tables) != 1 || tables[0].TableName != "alpha" {
		t.Fatalf("conn1 tables = %+v, want [alpha]", tables)
	}

	if _, err := mgr.Connect(t.Context(), conn2.ID); err != nil {
		t.Fatal(err)
	}
	tables, err = mgr.ListTables(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	if len(tables) != 1 || tables[0].TableName != "beta" {
		t.Fatalf("conn2 tables = %+v, want [beta]", tables)
	}

	cfg, err := store.Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.Connections[0].DBString != raw1 || cfg.Connections[1].DBString != raw2 {
		t.Fatalf("saved db_string mutated: %+v", cfg.Connections)
	}

	if _, err := mgr.UpdateConnection(conn2.ID, "Two Renamed", raw2, true); err != nil {
		t.Fatal(err)
	}
	snap, err := mgr.Snapshot()
	if err != nil {
		t.Fatal(err)
	}
	if snap.ActiveConnection == nil || snap.ActiveConnection.Name != "Two Renamed" || !snap.ActiveConnection.Default {
		t.Fatalf("active connection metadata not refreshed: %+v", snap.ActiveConnection)
	}

	if err := mgr.DeleteConnection(conn2.ID); err != nil {
		t.Fatal(err)
	}
	snap, err = mgr.Snapshot()
	if err != nil {
		t.Fatal(err)
	}
	if snap.Status != ConnectionStatusDisconnected {
		t.Fatalf("expected disconnected after deleting active connection, got %+v", snap)
	}
}

func TestConnectionManagerTestConnectionBehavior(t *testing.T) {
	t.Parallel()
	mgr, _ := newTestManager(t)
	dir := t.TempDir()

	t.Run("non-existent sqlite file in existing dir does not create file", func(t *testing.T) {
		t.Parallel()
		missingFile := filepath.Join(dir, "future.db")
		res, err := mgr.TestConnection(context.Background(), missingFile)
		if err != nil {
			t.Fatal(err)
		}
		if !res.OK || res.Driver != configs.DriverSQLite {
			t.Fatalf("unexpected result: %+v", res)
		}
		if _, statErr := os.Stat(missingFile); !errors.Is(statErr, os.ErrNotExist) {
			t.Fatalf("expected file not to be created, statErr = %v", statErr)
		}
	})

	t.Run("sqlite file in missing parent directory reports failure", func(t *testing.T) {
		t.Parallel()
		missingDirFile := filepath.Join(dir, "no-such-dir", "future.db")
		res, err := mgr.TestConnection(context.Background(), missingDirFile)
		if err != nil {
			t.Fatal(err)
		}
		if res.OK {
			t.Fatalf("expected OK=false for missing parent dir, got %+v", res)
		}
	})

	t.Run("existing sqlite file pings without creating rowsql_history", func(t *testing.T) {
		t.Parallel()
		existing := filepath.Join(dir, "existing.db")
		createSQLiteDBWithTable(t, existing, "items")

		res, err := mgr.TestConnection(context.Background(), existing)
		if err != nil {
			t.Fatal(err)
		}
		if !res.OK || res.Driver != configs.DriverSQLite {
			t.Fatalf("unexpected result: %+v", res)
		}

		db, err := sqlx.ConnectContext(t.Context(), string(configs.DriverSQLite), existing)
		if err != nil {
			t.Fatal(err)
		}
		defer func() { _ = db.Close() }()

		var count int
		if err := db.GetContext(
			t.Context(),
			&count,
			"SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='rowsql_history'",
		); err != nil {
			t.Fatal(err)
		}
		if count != 0 {
			t.Fatalf("TestConnection must not create rowsql_history, found %d", count)
		}
	})

	t.Run("unrecognized dsn returns invalid connection error", func(t *testing.T) {
		t.Parallel()
		if _, err := mgr.TestConnection(
			context.Background(),
			"not-a-dsn",
		); !errors.Is(
			err,
			apperr.ErrorInvalidConnection,
		) {
			t.Fatalf("err = %v, want ErrorInvalidConnection", err)
		}
	})
}

func TestConnectionManagerInvalidConfigSnapshotAndReset(t *testing.T) {
	t.Parallel()
	cfgPath := filepath.Join(t.TempDir(), "config.json")
	broken := `{"connections":[{"id":"c1","name":"Bad","db_string":""}]}`
	if err := os.WriteFile(cfgPath, []byte(broken), 0o600); err != nil {
		t.Fatal(err)
	}

	store, err := configs.OpenStore(cfgPath)
	if err != nil {
		t.Fatal(err)
	}
	mgr := NewConnectionManager(store, 10)
	t.Cleanup(func() { _ = mgr.Close() })

	snap, err := mgr.Snapshot()
	if err != nil {
		t.Fatal(err)
	}
	if snap.Status != ConnectionStatusDisconnected || snap.ConfigError == "" || snap.ConfigPath != cfgPath {
		t.Fatalf("unexpected invalid config snapshot: %+v", snap)
	}
	if len(snap.Connections) != 0 {
		t.Fatalf("expected empty connections slice, got %+v", snap.Connections)
	}

	res, err := mgr.ResetConfig()
	if err != nil {
		t.Fatal(err)
	}
	if res.ConfigPath != cfgPath || res.BackupPath == "" {
		t.Fatalf("unexpected reset result: %+v", res)
	}
	backupRaw, err := os.ReadFile(res.BackupPath)
	if err != nil {
		t.Fatal(err)
	}
	if string(backupRaw) != broken {
		t.Fatalf("backup content = %q, want %q", string(backupRaw), broken)
	}

	snap, err = mgr.Snapshot()
	if err != nil {
		t.Fatal(err)
	}
	if snap.ConfigError != "" {
		t.Fatalf("expected configError to clear after reset, got %q", snap.ConfigError)
	}
}

func TestConnectionManagerMissingConfigSnapshotAndReset(t *testing.T) {
	t.Parallel()
	dir := filepath.Join(t.TempDir(), "missing-parent")
	cfgPath := filepath.Join(dir, "config.json")
	store, err := configs.OpenStore(cfgPath)
	if err != nil {
		t.Fatal(err)
	}
	mgr := NewConnectionManager(store, 10)
	t.Cleanup(func() { _ = mgr.Close() })

	if err := os.RemoveAll(dir); err != nil {
		t.Fatal(err)
	}

	snap, err := mgr.Snapshot()
	if err != nil {
		t.Fatal(err)
	}
	if !snap.ConfigMissing || snap.ConfigError == "" || snap.ConfigPath != cfgPath {
		t.Fatalf("expected missing config snapshot, got %+v", snap)
	}

	res, err := mgr.ResetConfig()
	if err != nil {
		t.Fatal(err)
	}
	if res.BackupPath != "" || res.ConfigPath != cfgPath {
		t.Fatalf("unexpected reset result for missing config: %+v", res)
	}

	snap, err = mgr.Snapshot()
	if err != nil {
		t.Fatal(err)
	}
	if snap.ConfigMissing || snap.ConfigError != "" {
		t.Fatalf("expected missing/error flags cleared after reset, got %+v", snap)
	}
}
