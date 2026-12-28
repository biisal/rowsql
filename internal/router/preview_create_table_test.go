package router

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/biisal/rowsql/configs"
	"github.com/biisal/rowsql/internal/database/models"
	"github.com/biisal/rowsql/internal/database/queries"
	"github.com/biisal/rowsql/internal/database/repo"
	"github.com/biisal/rowsql/internal/service"
)

func newPreviewMux(t *testing.T, driver configs.Driver) *http.ServeMux {
	t.Helper()
	queryBuilder, err := queries.NewBuilder(driver, 10)
	if err != nil {
		t.Fatal(err)
	}
	dbRepo := repo.New(nil, driver, queryBuilder, 10)
	dbService := service.NewService(dbRepo, 10)
	handler := NewHandler(dbService, 10)

	mux := http.NewServeMux()
	RegisterRoutes(NewAPI(mux, &configs.Config{}), handler)
	return mux
}

func TestPreviewCreateTable(t *testing.T) {
	t.Parallel()
	tests := []struct {
		name      string
		driver    configs.Driver
		tableName string
		inputs    []models.ColValue
		wantCode  int
		wantQuery string
	}{
		{
			name:      "postgres serial and varchar unique",
			driver:    configs.DriverPostgres,
			tableName: "users",
			inputs: []models.ColValue{
				{
					ColumnName: "id",
					ColumnType: models.ColType{
						DataType:         "integer",
						InputType:        "number",
						IsPk:             true,
						HasAutoIncrement: true,
					},
				},
				{
					ColumnName: "email",
					Size:       255,
					ColumnType: models.ColType{
						DataType:  "varchar",
						InputType: "text",
						HasSize:   true,
						IsNull:    true,
						IsUnique:  true,
					},
				},
			},
			wantCode:  http.StatusOK,
			wantQuery: `CREATE TABLE "users" ("id" SERIAL NOT NULL PRIMARY KEY, "email" VARCHAR(255) UNIQUE)`,
		},
		{
			name:      "mysql auto increment and varchar unique",
			driver:    configs.DriverMySQL,
			tableName: "users",
			inputs: []models.ColValue{
				{
					ColumnName: "id",
					ColumnType: models.ColType{
						DataType:         "int",
						InputType:        "number",
						IsPk:             true,
						HasAutoIncrement: true,
					},
				},
				{
					ColumnName: "email",
					Size:       255,
					ColumnType: models.ColType{
						DataType:  "varchar",
						InputType: "text",
						HasSize:   true,
						IsNull:    true,
						IsUnique:  true,
					},
				},
			},
			wantCode:  http.StatusOK,
			wantQuery: "CREATE TABLE `users` (`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT, `email` VARCHAR(255) UNIQUE)",
		},
		{
			name:      "sqlite autoincrement and numeric default",
			driver:    configs.DriverSQLite,
			tableName: "users",
			inputs: []models.ColValue{
				{
					ColumnName: "id",
					ColumnType: models.ColType{
						DataType:         "integer",
						InputType:        "number",
						IsPk:             true,
						HasAutoIncrement: true,
					},
				},
				{
					ColumnName:   "score",
					DefaultValue: float64(0),
					ColumnType: models.ColType{
						DataType:   "integer",
						InputType:  "number",
						HasDefault: true,
					},
				},
			},
			wantCode:  http.StatusOK,
			wantQuery: `CREATE TABLE "users" ("id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT, "score" INTEGER NOT NULL DEFAULT 0)`,
		},
		{
			name:      "invalid table name returns 400",
			driver:    configs.DriverPostgres,
			tableName: "123bad",
			inputs: []models.ColValue{
				{
					ColumnName: "id",
					ColumnType: models.ColType{DataType: "integer", InputType: "number"},
				},
			},
			wantCode: http.StatusBadRequest,
		},
		{
			name:      "auto increment without primary key returns 400",
			driver:    configs.DriverMySQL,
			tableName: "users",
			inputs: []models.ColValue{
				{
					ColumnName: "id",
					ColumnType: models.ColType{
						DataType:         "int",
						InputType:        "number",
						HasAutoIncrement: true,
					},
				},
			},
			wantCode: http.StatusBadRequest,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			mux := newPreviewMux(t, tt.driver)
			payload, err := json.Marshal(map[string]any{
				"tableName": tt.tableName,
				"inputs":    tt.inputs,
			})
			if err != nil {
				t.Fatal(err)
			}

			req := httptest.NewRequestWithContext(
				t.Context(),
				http.MethodPost,
				"/api/v1/tables/form/new/preview",
				bytes.NewReader(payload),
			)
			req.Header.Set("Content-Type", "application/json")
			rec := httptest.NewRecorder()
			mux.ServeHTTP(rec, req)

			if rec.Code != tt.wantCode {
				t.Fatalf("status = %d, want %d; body = %s", rec.Code, tt.wantCode, rec.Body.String())
			}

			if tt.wantCode == http.StatusOK {
				var body struct {
					Query string `json:"query"`
				}
				if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
					t.Fatal(err)
				}
				if body.Query != tt.wantQuery {
					t.Fatalf("query = %q, want %q", body.Query, tt.wantQuery)
				}
			}
		})
	}
}
