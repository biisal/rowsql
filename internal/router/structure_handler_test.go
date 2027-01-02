package router

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"

	"github.com/biisal/rowsql/configs"
	"github.com/biisal/rowsql/internal/database/queries"
	"github.com/biisal/rowsql/internal/database/repo"
	"github.com/biisal/rowsql/internal/service"
	"github.com/jmoiron/sqlx"

	_ "modernc.org/sqlite"
)

func newStructureTestMux(t *testing.T, statements ...string) *http.ServeMux {
	t.Helper()
	db, err := sqlx.Open("sqlite", filepath.Join(t.TempDir(), "structure.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })

	for _, statement := range statements {
		if _, err := db.Exec(statement); err != nil {
			t.Fatalf("%s: %v", statement, err)
		}
	}

	builder, err := queries.NewBuilder(configs.DriverSQLite, 10)
	if err != nil {
		t.Fatal(err)
	}
	dbRepo := repo.New(db, configs.DriverSQLite, builder, 10)
	handler := NewHandler(service.NewService(dbRepo, 10), 10)

	mux := http.NewServeMux()
	RegisterRoutes(NewAPI(mux), handler)
	return mux
}

func TestGetTableStructureEndpoint(t *testing.T) {
	t.Parallel()
	mux := newStructureTestMux(
		t,
		"CREATE TABLE parents (id INTEGER PRIMARY KEY)",
		"CREATE TABLE children (id INTEGER PRIMARY KEY, parent_id INTEGER NOT NULL REFERENCES parents(id) ON DELETE CASCADE)",
		"CREATE INDEX idx_children_parent ON children (parent_id)",
		"CREATE TABLE bare (note TEXT)",
	)

	t.Run("returns full structure JSON", func(t *testing.T) {
		t.Parallel()
		req := httptest.NewRequestWithContext(t.Context(), http.MethodGet, "/api/v1/tables/children/structure", nil)
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200; body = %s", rec.Code, rec.Body.String())
		}

		var raw map[string]any
		if err := json.Unmarshal(rec.Body.Bytes(), &raw); err != nil {
			t.Fatal(err)
		}
		if raw["tableName"] != "children" {
			t.Errorf("tableName = %v", raw["tableName"])
		}
		if def, _ := raw["createDefinition"].(string); !strings.Contains(def, "CREATE TABLE") {
			t.Errorf("createDefinition = %v", raw["createDefinition"])
		}
		if _, hasEngine := raw["engineInfo"]; hasEngine {
			t.Errorf("sqlite response should omit engineInfo, got %v", raw["engineInfo"])
		}
		fks, ok := raw["foreignKeys"].([]any)
		if !ok || len(fks) != 1 {
			t.Errorf("foreignKeys = %#v", raw["foreignKeys"])
		}
		indexes, ok := raw["indexes"].([]any)
		if !ok || len(indexes) != 1 {
			t.Errorf("indexes = %#v", raw["indexes"])
		}
	})

	t.Run("bare table returns empty arrays", func(t *testing.T) {
		t.Parallel()
		req := httptest.NewRequestWithContext(t.Context(), http.MethodGet, "/api/v1/tables/bare/structure", nil)
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200; body = %s", rec.Code, rec.Body.String())
		}

		var raw map[string]any
		if err := json.Unmarshal(rec.Body.Bytes(), &raw); err != nil {
			t.Fatal(err)
		}
		if _, hasPK := raw["primaryKey"]; hasPK {
			t.Errorf("primaryKey should be omitted, got %v", raw["primaryKey"])
		}
		if indexes, ok := raw["indexes"].([]any); !ok || len(indexes) != 0 {
			t.Errorf("indexes = %#v, want []", raw["indexes"])
		}
		if fks, ok := raw["foreignKeys"].([]any); !ok || len(fks) != 0 {
			t.Errorf("foreignKeys = %#v, want []", raw["foreignKeys"])
		}
	})

	t.Run("missing table returns 404", func(t *testing.T) {
		t.Parallel()
		req := httptest.NewRequestWithContext(t.Context(), http.MethodGet, "/api/v1/tables/missing/structure", nil)
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, req)

		if rec.Code != http.StatusNotFound {
			t.Fatalf("status = %d, want 404; body = %s", rec.Code, rec.Body.String())
		}
	})

	t.Run("disconnected manager returns 409", func(t *testing.T) {
		t.Parallel()
		store, err := configs.OpenStore(filepath.Join(t.TempDir(), "config.json"))
		if err != nil {
			t.Fatal(err)
		}
		manager := service.NewConnectionManager(store, 10)
		disconnectedMux := http.NewServeMux()
		RegisterRoutes(NewAPI(disconnectedMux), NewHandler(manager, 10))

		req := httptest.NewRequestWithContext(t.Context(), http.MethodGet, "/api/v1/tables/children/structure", nil)
		rec := httptest.NewRecorder()
		disconnectedMux.ServeHTTP(rec, req)

		if rec.Code != http.StatusConflict {
			t.Fatalf("status = %d, want 409; body = %s", rec.Code, rec.Body.String())
		}
	})
}
