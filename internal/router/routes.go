// Package router contains the handler for the database
package router

import (
	"net/http"

	"github.com/biisal/rowsql/frontend"
	"github.com/biisal/rowsql/internal/logger"
	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humago"
)

func NewAPI(mux *http.ServeMux) huma.API {
	config := huma.DefaultConfig("RowSQL API", "1.0.0")
	config.AllowAdditionalPropertiesByDefault = true
	api := humago.New(mux, config)
	return api
}

func MountRouter(handler DBHandler, connHandler ConnectionHandler) (*http.ServeMux, error) {
	mux := http.NewServeMux()
	mux.Handle("GET /", frontend.ReactHandler("/"))
	api := NewAPI(mux)
	RegisterRoutes(api, handler)
	RegisterConnectionRoutes(api, connHandler)
	huma.NewErrorWithContext = func(_ huma.Context, status int, msg string, errs ...error) huma.StatusError {
		for _, err := range errs {
			logger.Errorln(err)
		}
		return huma.NewError(status, msg, errs...)
	}
	return mux, nil
}

func RegisterRoutes(api huma.API, h DBHandler) {
	huma.Register(api, huma.Operation{
		OperationID: "listRows",
		Method:      http.MethodGet,
		Path:        "/api/v1/tables/{tableName}",
		Summary:     "List rows of a table",
		Tags:        []string{"rows"},
	}, h.ListRows)

	huma.Register(api, huma.Operation{
		OperationID: "listTables",
		Method:      http.MethodGet,
		Path:        "/api/v1/tables",
		Summary:     "List of all tables",
		Tags:        []string{"tables"},
	}, h.ListTables)

	huma.Register(api, huma.Operation{
		OperationID: "listColumns",
		Method:      http.MethodGet,
		Path:        "/api/v1/tables/{tableName}/columns",
		Summary:     "List columns of a table",
		Tags:        []string{"columns"},
	}, h.ListColumns)

	huma.Register(api, huma.Operation{
		OperationID: "getTableStructure",
		Method:      http.MethodGet,
		Path:        "/api/v1/tables/{tableName}/structure",
		Summary:     "Get full table structure",
		Tags:        []string{"tables"},
	}, h.GetTableStructure)

	huma.Register(api, huma.Operation{
		OperationID: "rowInsertOrUpdateForm",
		Method:      http.MethodGet,
		Path:        "/api/v1/tables/{tableName}/form",
		Summary:     "Get row insert/update form metadata",
		Tags:        []string{"rows"},
	}, h.RowInsertOrUpdateForm)

	huma.Register(api, huma.Operation{
		OperationID: "insertOrUpdateRow",
		Method:      http.MethodPost,
		Path:        "/api/v1/tables/{tableName}/form",
		Summary:     "Insert or update a row",
		Tags:        []string{"rows"},
	}, h.InsertOrUpdateRow)

	huma.Register(api, huma.Operation{
		OperationID: "deleteRow",
		Method:      http.MethodDelete,
		Path:        "/api/v1/tables/{tableName}/row/{key}",
		Summary:     "Delete a row",
		Tags:        []string{"rows"},
	}, h.DeleteRow)

	huma.Register(api, huma.Operation{
		OperationID: "newTableFormFileds",
		Method:      http.MethodGet,
		Path:        "/api/v1/tables/form/new",
		Summary:     "Get data types for new table form",
		Tags:        []string{"tables"},
	}, h.NewTableFormFields)

	huma.Register(api, huma.Operation{
		OperationID: "createNewTable",
		Method:      http.MethodPost,
		Path:        "/api/v1/tables/form/new",
		Summary:     "Create a new table",
		Tags:        []string{"tables"},
	}, h.CreateNewTable)

	huma.Register(api, huma.Operation{
		OperationID: "previewCreateTable",
		Method:      http.MethodPost,
		Path:        "/api/v1/tables/form/new/preview",
		Summary:     "Preview SQL DDL for creating a new table",
		Tags:        []string{"tables"},
	}, h.PreviewCreateTable)

	huma.Register(api, huma.Operation{
		OperationID: "deleteTable",
		Method:      http.MethodDelete,
		Path:        "/api/v1/tables",
		Summary:     "Delete a table",
		Tags:        []string{"tables"},
	}, h.DeleteTable)

	huma.Register(api, huma.Operation{
		OperationID: "listHistory",
		Method:      http.MethodGet,
		Path:        "/api/v1/history",
		Summary:     "List query history",
		Tags:        []string{"history"},
	}, h.ListHistory)

	huma.Register(api, huma.Operation{
		OperationID: "listRecentHistory",
		Method:      http.MethodGet,
		Path:        "/api/v1/history/recent",
		Summary:     "List recent history",
		Tags:        []string{"history"},
	}, h.ListRecentHistory)
	huma.Register(api, huma.Operation{
		OperationID: "runSQLQuery",
		Method:      http.MethodPost,
		Path:        "/api/v1/run-sql",
		Summary:     "Run SQL query",
		Tags:        []string{"sql"},
	}, h.HandleRunSQLQuery)
}

func RegisterConnectionRoutes(api huma.API, h ConnectionHandler) {
	huma.Register(api, huma.Operation{
		OperationID: "listConnections",
		Method:      http.MethodGet,
		Path:        "/api/v1/connections",
		Summary:     "List saved connections and active status",
		Tags:        []string{"connections"},
	}, h.ListConnections)

	huma.Register(api, huma.Operation{
		OperationID: "createConnection",
		Method:      http.MethodPost,
		Path:        "/api/v1/connections",
		Summary:     "Save a new database connection",
		Tags:        []string{"connections"},
	}, h.CreateConnection)

	huma.Register(api, huma.Operation{
		OperationID: "updateConnection",
		Method:      http.MethodPut,
		Path:        "/api/v1/connections/{id}",
		Summary:     "Update a saved database connection",
		Tags:        []string{"connections"},
	}, h.UpdateConnection)

	huma.Register(api, huma.Operation{
		OperationID: "deleteConnection",
		Method:      http.MethodDelete,
		Path:        "/api/v1/connections/{id}",
		Summary:     "Delete a saved database connection",
		Tags:        []string{"connections"},
	}, h.DeleteConnection)

	huma.Register(api, huma.Operation{
		OperationID: "testConnection",
		Method:      http.MethodPost,
		Path:        "/api/v1/connections/test",
		Summary:     "Test a database connection string",
		Tags:        []string{"connections"},
	}, h.TestConnection)

	huma.Register(api, huma.Operation{
		OperationID: "connectConnection",
		Method:      http.MethodPost,
		Path:        "/api/v1/connections/{id}/connect",
		Summary:     "Connect to a saved database connection",
		Tags:        []string{"connections"},
	}, h.ConnectConnection)

	huma.Register(api, huma.Operation{
		OperationID: "disconnectConnection",
		Method:      http.MethodPost,
		Path:        "/api/v1/connections/disconnect",
		Summary:     "Disconnect the active database connection",
		Tags:        []string{"connections"},
	}, h.DisconnectConnection)

	huma.Register(api, huma.Operation{
		OperationID: "resetConfig",
		Method:      http.MethodPost,
		Path:        "/api/v1/connections/reset-config",
		Summary:     "Back up config.json with a timestamp and create a fresh default config",
		Tags:        []string{"connections"},
	}, h.ResetConfig)
}
