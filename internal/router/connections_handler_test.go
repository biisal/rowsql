package router

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"

	"github.com/biisal/rowsql/configs"
	"github.com/biisal/rowsql/internal/service"
	"github.com/jmoiron/sqlx"
)

func createTestSQLite(t *testing.T, path, tableName string) {
	t.Helper()
	db, err := sqlx.ConnectContext(t.Context(), string(configs.DriverSQLite), path)
	if err != nil {
		t.Fatalf("failed to create sqlite db: %v", err)
	}
	defer func() { _ = db.Close() }()
	if _, err := db.ExecContext(t.Context(), "CREATE TABLE "+tableName+" (id INTEGER PRIMARY KEY)"); err != nil {
		t.Fatalf("failed to create table: %v", err)
	}
}

func doJSONRequest(
	t *testing.T,
	handler http.Handler,
	method string,
	path string,
	token string,
	body any,
) *httptest.ResponseRecorder {
	t.Helper()
	var buf *bytes.Reader
	if body != nil {
		payload, err := json.Marshal(body)
		if err != nil {
			t.Fatal(err)
		}
		buf = bytes.NewReader(payload)
	} else {
		buf = bytes.NewReader(nil)
	}

	req := httptest.NewRequestWithContext(t.Context(), method, path, buf)
	req.Host = "127.0.0.1:8080"
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	return rec
}

func TestConnectionRoutesLifecycleAndAuth(t *testing.T) {
	t.Parallel()
	const token = "test-session-token"

	store, err := configs.OpenStore(filepath.Join(t.TempDir(), "config.json"))
	if err != nil {
		t.Fatal(err)
	}
	mgr := service.NewConnectionManager(store, 10)
	t.Cleanup(func() { _ = mgr.Close() })

	mux, err := MountRouter(NewHandler(mgr, 10), NewConnectionHandler(mgr))
	if err != nil {
		t.Fatal(err)
	}
	guarded := RequireLocalAccess(token)(mux)

	// Unauthenticated request rejected.
	if rec := doJSONRequest(
		t,
		guarded,
		http.MethodGet,
		"/api/v1/connections",
		"",
		nil,
	); rec.Code != http.StatusUnauthorized {
		t.Fatalf("unauth GET /api/v1/connections status = %d, want 401", rec.Code)
	}

	// Disconnected DB endpoints return 409 Conflict.
	for _, path := range []string{"/api/v1/tables", "/api/v1/tables/users", "/api/v1/tables/form/new"} {
		rec := doJSONRequest(t, guarded, http.MethodGet, path, token, nil)
		if rec.Code != http.StatusConflict {
			t.Fatalf("disconnected GET %s status = %d, want 409; body = %s", path, rec.Code, rec.Body.String())
		}
	}

	// Invalid DSN returns 400 Bad Request.
	badCreate := doJSONRequest(t, guarded, http.MethodPost, "/api/v1/connections", token, map[string]any{
		"name":     "Bad",
		"dbString": "invalid-dsn",
	})
	if badCreate.Code != http.StatusBadRequest {
		t.Fatalf("invalid POST /api/v1/connections status = %d, want 400", badCreate.Code)
	}

	// Test valid temp SQLite file path.
	dbPath := filepath.Join(t.TempDir(), "one.db")
	createTestSQLite(t, dbPath, "alpha")

	testRec := doJSONRequest(t, guarded, http.MethodPost, "/api/v1/connections/test", token, map[string]any{
		"dbString": dbPath,
	})
	if testRec.Code != http.StatusOK {
		t.Fatalf("POST /api/v1/connections/test status = %d, want 200; body = %s", testRec.Code, testRec.Body.String())
	}
	var testRes service.TestConnectionResult
	if err := json.Unmarshal(testRec.Body.Bytes(), &testRes); err != nil {
		t.Fatal(err)
	}
	if !testRes.OK || testRes.Driver != configs.DriverSQLite {
		t.Fatalf("unexpected test result: %+v", testRes)
	}

	// Create connection.
	createRec := doJSONRequest(t, guarded, http.MethodPost, "/api/v1/connections", token, map[string]any{
		"name":     "SQLite One",
		"dbString": dbPath,
		"default":  true,
	})
	if createRec.Code != http.StatusOK {
		t.Fatalf("POST /api/v1/connections status = %d, want 200; body = %s", createRec.Code, createRec.Body.String())
	}
	var created service.ConnectionSummary
	if err := json.Unmarshal(createRec.Body.Bytes(), &created); err != nil {
		t.Fatal(err)
	}

	// Update existing and missing connection.
	updateRec := doJSONRequest(t, guarded, http.MethodPut, "/api/v1/connections/"+created.ID, token, map[string]any{
		"name":     "SQLite Updated",
		"dbString": dbPath,
		"default":  true,
	})
	if updateRec.Code != http.StatusOK {
		t.Fatalf(
			"PUT /api/v1/connections/{id} status = %d, want 200; body = %s",
			updateRec.Code,
			updateRec.Body.String(),
		)
	}
	missingUpdate := doJSONRequest(t, guarded, http.MethodPut, "/api/v1/connections/missing", token, map[string]any{
		"name":     "Nope",
		"dbString": dbPath,
	})
	if missingUpdate.Code != http.StatusNotFound {
		t.Fatalf("missing PUT status = %d, want 404", missingUpdate.Code)
	}

	// Connect and list tables.
	connectRec := doJSONRequest(t, guarded, http.MethodPost, "/api/v1/connections/"+created.ID+"/connect", token, nil)
	if connectRec.Code != http.StatusOK {
		t.Fatalf("POST connect status = %d, want 200; body = %s", connectRec.Code, connectRec.Body.String())
	}
	tablesRec := doJSONRequest(t, guarded, http.MethodGet, "/api/v1/tables", token, nil)
	if tablesRec.Code != http.StatusOK {
		t.Fatalf(
			"connected GET /api/v1/tables status = %d, want 200; body = %s",
			tablesRec.Code,
			tablesRec.Body.String(),
		)
	}

	// Disconnect and verify 409 returns.
	discRec := doJSONRequest(t, guarded, http.MethodPost, "/api/v1/connections/disconnect", token, nil)
	if discRec.Code != http.StatusOK && discRec.Code != http.StatusNoContent {
		t.Fatalf("POST disconnect status = %d, want 200 or 204", discRec.Code)
	}
	afterDisc := doJSONRequest(t, guarded, http.MethodGet, "/api/v1/tables", token, nil)
	if afterDisc.Code != http.StatusConflict {
		t.Fatalf("after disconnect GET /api/v1/tables status = %d, want 409", afterDisc.Code)
	}

	// Delete connection.
	delRec := doJSONRequest(t, guarded, http.MethodDelete, "/api/v1/connections/"+created.ID, token, nil)
	if delRec.Code != http.StatusOK && delRec.Code != http.StatusNoContent {
		t.Fatalf("DELETE connection status = %d, want 200 or 204", delRec.Code)
	}
}

func TestInvalidConfigSnapshotAndResetRoute(t *testing.T) {
	t.Parallel()
	const token = "reset-test-token"
	cfgPath := filepath.Join(t.TempDir(), "config.json")
	broken := `{"connections":[{"id":"c1","name":"Bad","db_string":""}]}`
	if err := os.WriteFile(cfgPath, []byte(broken), 0o600); err != nil {
		t.Fatal(err)
	}

	store, err := configs.OpenStore(cfgPath)
	if err != nil {
		t.Fatal(err)
	}
	mgr := service.NewConnectionManager(store, 10)
	t.Cleanup(func() { _ = mgr.Close() })

	mux, err := MountRouter(NewHandler(mgr, 10), NewConnectionHandler(mgr))
	if err != nil {
		t.Fatal(err)
	}
	guarded := RequireLocalAccess(token)(mux)

	snapRec := doJSONRequest(t, guarded, http.MethodGet, "/api/v1/connections", token, nil)
	if snapRec.Code != http.StatusOK {
		t.Fatalf("GET /api/v1/connections status = %d, want 200; body = %s", snapRec.Code, snapRec.Body.String())
	}
	var snap service.ConnectionSnapshot
	if err := json.Unmarshal(snapRec.Body.Bytes(), &snap); err != nil {
		t.Fatal(err)
	}
	if snap.ConfigError == "" || snap.ConfigPath != cfgPath {
		t.Fatalf("expected configError and configPath, got %+v", snap)
	}

	unauthReset := doJSONRequest(t, guarded, http.MethodPost, "/api/v1/connections/reset-config", "", nil)
	if unauthReset.Code != http.StatusUnauthorized {
		t.Fatalf("unauth reset-config status = %d, want 401", unauthReset.Code)
	}

	resetRec := doJSONRequest(t, guarded, http.MethodPost, "/api/v1/connections/reset-config", token, nil)
	if resetRec.Code != http.StatusOK {
		t.Fatalf("POST reset-config status = %d, want 200; body = %s", resetRec.Code, resetRec.Body.String())
	}
	var resetRes service.ResetConfigResult
	if err := json.Unmarshal(resetRec.Body.Bytes(), &resetRes); err != nil {
		t.Fatal(err)
	}
	backupRaw, err := os.ReadFile(resetRes.BackupPath)
	if err != nil {
		t.Fatalf("expected backup file at %q: %v", resetRes.BackupPath, err)
	}
	if string(backupRaw) != broken {
		t.Fatalf("backup content = %q, want %q", string(backupRaw), broken)
	}

	afterRec := doJSONRequest(t, guarded, http.MethodGet, "/api/v1/connections", token, nil)
	if afterRec.Code != http.StatusOK {
		t.Fatalf("after reset GET status = %d, want 200", afterRec.Code)
	}
	var afterSnap service.ConnectionSnapshot
	if err := json.Unmarshal(afterRec.Body.Bytes(), &afterSnap); err != nil {
		t.Fatal(err)
	}
	if afterSnap.ConfigError != "" {
		t.Fatalf("expected empty configError after reset, got %q", afterSnap.ConfigError)
	}

	// Deleting config.json after startup surfaces configMissing: true and resets cleanly.
	if err := os.Remove(cfgPath); err != nil {
		t.Fatal(err)
	}
	missingRec := doJSONRequest(t, guarded, http.MethodGet, "/api/v1/connections", token, nil)
	if missingRec.Code != http.StatusOK {
		t.Fatalf("missing GET status = %d, want 200; body = %s", missingRec.Code, missingRec.Body.String())
	}
	var missingSnap service.ConnectionSnapshot
	if err := json.Unmarshal(missingRec.Body.Bytes(), &missingSnap); err != nil {
		t.Fatal(err)
	}
	if !missingSnap.ConfigMissing || missingSnap.ConfigError == "" {
		t.Fatalf("expected configMissing=true and configError, got %+v", missingSnap)
	}

	recreateRec := doJSONRequest(t, guarded, http.MethodPost, "/api/v1/connections/reset-config", token, nil)
	if recreateRec.Code != http.StatusOK {
		t.Fatalf("recreate reset-config status = %d, want 200; body = %s", recreateRec.Code, recreateRec.Body.String())
	}
	var recreateRes service.ResetConfigResult
	if err := json.Unmarshal(recreateRec.Body.Bytes(), &recreateRes); err != nil {
		t.Fatal(err)
	}
	if recreateRes.BackupPath != "" {
		t.Fatalf("expected empty backupPath when recreating missing file, got %+v", recreateRes)
	}
	if _, err := os.Stat(cfgPath); err != nil {
		t.Fatalf("expected recreated config file at %q: %v", cfgPath, err)
	}
}
