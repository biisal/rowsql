package repo

import (
	"slices"
	"sort"

	"github.com/biisal/rowsql/internal/apperr"
	"github.com/biisal/rowsql/internal/database/models"
	"github.com/biisal/rowsql/internal/database/rowkey"
)

type rowKeyPlan struct {
	kind    rowkey.Kind
	columns []string
}

func planRowKey(columns []models.ColValue) rowKeyPlan {
	primaryColumns := orderedKeyColumns(columns, func(col models.ColValue) int {
		return col.ColumnType.PkPosition
	})
	if len(primaryColumns) > 0 {
		return rowKeyPlan{
			kind:    rowkey.KindPrimary,
			columns: primaryColumns,
		}
	}

	uniqueColumns := orderedKeyColumns(columns, func(col models.ColValue) int {
		return col.ColumnType.UniqueKeyPosition
	})
	if len(uniqueColumns) > 0 {
		return rowKeyPlan{
			kind:    rowkey.KindUnique,
			columns: uniqueColumns,
		}
	}

	return rowKeyPlan{}
}

func (p rowKeyPlan) hasKey() bool {
	return p.kind != "" && len(p.columns) > 0
}

func (p rowKeyPlan) matches(key rowkey.Key) bool {
	return p.hasKey() && key.Kind == p.kind && slices.Equal(key.Columns, p.columns)
}

func orderedKeyColumns(columns []models.ColValue, position func(models.ColValue) int) []string {
	keyColumns := make([]models.ColValue, 0)
	for _, column := range columns {
		if position(column) > 0 {
			keyColumns = append(keyColumns, column)
		}
	}
	if len(keyColumns) == 0 {
		return nil
	}
	sort.Slice(keyColumns, func(i, j int) bool {
		return position(keyColumns[i]) < position(keyColumns[j])
	})
	return columnNames(keyColumns)
}

func (p rowKeyPlan) defaultOrderColumns() []string {
	if !p.hasKey() {
		return nil
	}
	return p.columns
}

func (p rowKeyPlan) buildKey(valuesByColumn map[string]any) rowkey.Key {
	key := rowkey.Key{Kind: p.kind, Columns: p.columns, Values: make([]any, len(p.columns))}
	for index, column := range p.columns {
		key.Values[index] = rowkey.NormalizeValue(valuesByColumn[column])
	}
	return key
}

func columnNames(columns []models.ColValue) []string {
	names := make([]string, len(columns))
	for index, column := range columns {
		names[index] = column.ColumnName
	}
	return names
}

func alignWithSchema(submitted []models.ColValue, schema []models.ColValue) ([]models.ColValue, error) {
	schemaByName := make(map[string]models.ColValue, len(schema))
	for _, column := range schema {
		schemaByName[column.ColumnName] = column
	}

	aligned := make([]models.ColValue, 0, len(submitted))
	for _, column := range submitted {
		known, found := schemaByName[column.ColumnName]
		if !found {
			return nil, apperr.NewAppErr(apperr.ErrorInvalidColumn, apperr.ErrorInvalidColumn)
		}
		known.Value = column.Value
		aligned = append(aligned, known)
	}
	return aligned, nil
}
