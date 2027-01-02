package router

import (
	"context"
	"errors"
	"strings"

	"github.com/biisal/rowsql/internal/apperr"
	"github.com/biisal/rowsql/internal/database/models"
	"github.com/biisal/rowsql/internal/logger"
	"github.com/biisal/rowsql/internal/service"
	"github.com/danielgtaylor/huma/v2"
)

type DBHandler struct {
	service    service.DBService
	itemsLimit int
}

type BaseHTMLData struct {
	Tables []models.ListTablesRow
	Cols   []models.ColValue
}

type ErrorMessage struct {
	Message string
}

func NewHandler(service service.DBService, itemsLimit int) DBHandler {
	return DBHandler{
		service,
		itemsLimit,
	}
}

func (h *DBHandler) checkTableExists(ctx context.Context, tableName string) error {
	if err := h.service.CheckTableExists(ctx, tableName); err != nil {
		if errors.Is(err, apperr.ErrorNoActiveConnection) {
			return toHTTPError(err)
		}
		return huma.Error404NotFound("table not found", err)
	}
	return nil
}

func (h DBHandler) ListTables(ctx context.Context, input *struct{}) (*struct{ Body []models.ListTablesRow }, error) {
	tables, err := h.service.ListTables(ctx)
	if err != nil {
		return nil, toHTTPError(err)
	}

	logger.Info("Fetched %d tables", len(tables))
	return &struct{ Body []models.ListTablesRow }{Body: tables}, nil
}

type ListColumnsInput struct {
	TableName string `path:"tableName"`
}

func (h DBHandler) ListColumns(
	ctx context.Context,
	input *ListColumnsInput,
) (*struct{ Body []models.ColValue }, error) {
	if err := h.checkTableExists(ctx, input.TableName); err != nil {
		return nil, err
	}
	cols, err := h.service.ListCols(ctx, input.TableName)
	if err != nil {
		return nil, toHTTPError(err)
	}
	return &struct{ Body []models.ColValue }{Body: cols}, nil
}

type GetTableStructureInput struct {
	TableName string `path:"tableName"`
}

type GetTableStructureOutput struct {
	Body *models.TableStructure
}

func (h DBHandler) GetTableStructure(
	ctx context.Context,
	input *GetTableStructureInput,
) (*GetTableStructureOutput, error) {
	if err := h.checkTableExists(ctx, input.TableName); err != nil {
		return nil, err
	}
	structure, err := h.service.GetTableStructure(ctx, input.TableName)
	if err != nil {
		return nil, toHTTPError(err)
	}
	return &GetTableStructureOutput{Body: structure}, nil
}

type ListRowsInput struct {
	TableName string `path:"tableName"`
	Page      int    `query:"page" default:"1" minimum:"1"`
	Column    string `query:"column"`
	Order     string `query:"order" enum:"ASC,DESC"`
}
type ListRowsOutput struct {
	Body ListRowsResponse
}

func (h DBHandler) ListRows(ctx context.Context, input *ListRowsInput) (*ListRowsOutput, error) {
	tableName := input.TableName
	if err := h.checkTableExists(ctx, tableName); err != nil {
		return nil, err
	}

	columnName := strings.TrimSpace(input.Column)

	rows, err := h.service.ListRows(ctx, tableName, input.Page, columnName, input.Order)
	if err != nil {
		return nil, toHTTPError(err)
	}

	cols, err := h.service.ListCols(ctx, tableName)
	if err != nil {
		return nil, toHTTPError(err)
	}

	count, err := h.service.GetRowCount(ctx, tableName)
	if err != nil {
		return nil, toHTTPError(err)
	}

	return &ListRowsOutput{
		Body: ListRowsResponse{
			Page:        input.Page,
			Rows:        rows,
			Cols:        cols,
			RowCount:    count,
			ActiveTable: tableName,
			HasNextPage: h.service.HasNextPage(ctx, count, input.Page),
			TotalPages:  h.service.TotalPages(count),
		},
	}, nil
}

type RowInsertOrUpdateFormInput struct {
	TableName string `path:"tableName"`
	Key       string `query:"key"`
}

type RowInsertOrUpdateFormOutput struct {
	Body struct {
		Cols []models.ColValue `json:"cols"`
	}
}

func (h DBHandler) RowInsertOrUpdateForm(
	ctx context.Context,
	input *RowInsertOrUpdateFormInput,
) (*RowInsertOrUpdateFormOutput, error) {
	if err := h.checkTableExists(ctx, input.TableName); err != nil {
		return nil, err
	}
	colsMeta, err := h.service.ListCols(ctx, input.TableName)
	if err != nil {
		return nil, toHTTPError(err)
	}
	if input.Key != "" {
		initialRow, err := h.service.GetRow(ctx, input.TableName, input.Key)
		if err != nil {
			return nil, toHTTPError(err)
		}
		return &RowInsertOrUpdateFormOutput{
			Body: struct {
				Cols []models.ColValue `json:"cols"`
			}{
				Cols: initialRow,
			},
		}, nil
	}

	return &RowInsertOrUpdateFormOutput{
		Body: struct {
			Cols []models.ColValue `json:"cols"`
		}{
			Cols: colsMeta,
		},
	}, nil
}

type InsertOrUpdateRowInput struct {
	TableName string            `path:"tableName"`
	Key       string            `query:"key"`
	Body      []models.ColValue `json:"body"`
}

func (h DBHandler) InsertOrUpdateRow(ctx context.Context, input *InsertOrUpdateRowInput) (*struct{}, error) {
	tableName := input.TableName
	if err := h.checkTableExists(ctx, tableName); err != nil {
		return nil, err
	}
	form := input.Body
	key := strings.TrimSpace(input.Key)

	if key != "" {
		if err := h.service.UpdateRow(ctx, tableName, key, form); err != nil {
			return nil, toHTTPError(err)
		}
		logger.Success("Row updated successfully in table '%s'", tableName)
		return nil, nil
	}

	if err := h.service.InsertRow(ctx, tableName, form); err != nil {
		return nil, toHTTPError(err)
	}
	logger.Success("Row inserted successfully in table '%s'", tableName)
	return nil, nil
}

type DeleteRowInput struct {
	TableName string `path:"tableName"`
	Key       string `path:"key"`
}

func (h DBHandler) DeleteRow(ctx context.Context, input *DeleteRowInput) (*struct{}, error) {
	if err := h.checkTableExists(ctx, input.TableName); err != nil {
		return nil, err
	}
	if err := h.service.DeleteRow(ctx, input.TableName, input.Key); err != nil {
		return nil, toHTTPError(err)
	}
	logger.Success("Row deleted successfully from table '%s'", input.TableName)
	return nil, nil
}

func (h DBHandler) NewTableFormFields(
	ctx context.Context,
	input *struct{},
) (*struct{ Body *service.TableFormOptions }, error) {
	fields, err := h.service.GetTableFormDataTypes()
	if err != nil {
		return nil, toHTTPError(err)
	}
	if fields == nil {
		return nil, huma.Error500InternalServerError("no data found")
	}

	return &struct{ Body *service.TableFormOptions }{Body: fields}, nil
}

type CreateNewTableInput struct {
	Body struct {
		TableName string            `json:"tableName"`
		Inputs    []models.ColValue `json:"inputs"`
	}
}

type PreviewCreateTableOutput struct {
	Body struct {
		Query string `json:"query"`
	}
}

func (h DBHandler) PreviewCreateTable(
	ctx context.Context,
	input *CreateNewTableInput,
) (*PreviewCreateTableOutput, error) {
	req := input.Body
	query, err := h.service.PreviewCreateTable(req.TableName, req.Inputs)
	if err != nil {
		return nil, toHTTPError(err)
	}
	return &PreviewCreateTableOutput{
		Body: struct {
			Query string `json:"query"`
		}{
			Query: query,
		},
	}, nil
}

func (h DBHandler) CreateNewTable(ctx context.Context, input *CreateNewTableInput) (*struct{}, error) {
	req := input.Body
	if err := h.service.CreateTable(ctx, req.TableName, req.Inputs); err != nil {
		return nil, toHTTPError(err)
	}
	logger.Success("Table '%s' created successfully with %d columns", req.TableName, len(req.Inputs))
	return nil, nil
}

type DeleteTableRequest struct {
	TableName         string `json:"tableName"`
	VerificationQuery string `json:"verificationQuery"`
}

func (h *DBHandler) DeleteTable(ctx context.Context, input *struct{ Body DeleteTableRequest }) (*struct{}, error) {
	req := input.Body
	if err := h.checkTableExists(ctx, req.TableName); err != nil {
		return nil, err
	}
	if err := h.service.DeleteTable(ctx, req.TableName, req.VerificationQuery); err != nil {
		return nil, toHTTPError(err)
	}
	logger.Success("Table '%s' deleted successfully", req.TableName)
	return nil, nil
}

type ListHistoryInput struct {
	Page int `query:"page" default:"1"`
}

func (h *DBHandler) ListHistory(
	ctx context.Context,
	input *ListHistoryInput,
) (*struct{ Body []models.History }, error) {
	pageInt := max(input.Page, 1)

	history, err := h.service.ListHistory(ctx, pageInt)
	if err != nil {
		return nil, toHTTPError(err)
	}

	logger.Debug("Retrieved %d history entries (page %d)", len(history), pageInt)
	return &struct{ Body []models.History }{Body: history}, nil
}

func (h *DBHandler) ListRecentHistory(ctx context.Context, input *struct{}) (*struct{ Body []models.History }, error) {
	history, err := h.service.ListHistory(ctx, 1)
	if err != nil {
		return nil, toHTTPError(err)
	}

	if len(history) > 10 {
		history = history[:10]
	}

	return &struct{ Body []models.History }{Body: history}, nil
}

type RunSQLQueryInput struct {
	Body struct {
		Query string `json:"query"`
	}
}

type RunSQLQueryOutput struct {
	Body struct {
		*models.RunSQLQueryOutput
	}
}

func (h *DBHandler) HandleRunSQLQuery(ctx context.Context, input *RunSQLQueryInput) (*RunSQLQueryOutput, error) {
	result, err := h.service.RunSQLQuery(ctx, input.Body.Query)
	if err != nil {
		return nil, toHTTPError(err)
	}
	return &RunSQLQueryOutput{
		Body: struct {
			*models.RunSQLQueryOutput
		}{
			RunSQLQueryOutput: result,
		},
	}, nil
}
