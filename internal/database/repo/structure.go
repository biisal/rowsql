package repo

import (
	"cmp"
	"context"
	"database/sql"
	"errors"
	"slices"
	"strings"

	"github.com/biisal/rowsql/internal/apperr"
	"github.com/biisal/rowsql/internal/database/models"
	"github.com/biisal/rowsql/internal/database/queries"
)

func (q *Queries) GetTableStructure(ctx context.Context, tableName string) (*models.TableStructure, error) {
	schema, columns, err := q.listTableColumns(ctx, tableName)
	if err != nil {
		return nil, err
	}
	indexes, err := q.listTableIndexes(ctx, tableName)
	if err != nil {
		return nil, err
	}
	foreignKeys, err := q.listTableForeignKeys(ctx, tableName)
	if err != nil {
		return nil, err
	}
	createDefinition, pkName, err := q.getTableCreateDefinition(ctx, schema, tableName, columns)
	if err != nil {
		return nil, err
	}
	engineInfo, err := q.getTableEngineInfo(ctx, tableName)
	if err != nil {
		return nil, err
	}

	return &models.TableStructure{
		TableName:        tableName,
		TableSchema:      schema,
		CreateDefinition: createDefinition,
		Columns:          columns,
		PrimaryKey:       buildPrimaryKey(columns, indexes, pkName),
		Indexes:          indexes,
		ForeignKeys:      foreignKeys,
		EngineInfo:       engineInfo,
	}, nil
}

func (q *Queries) listTableColumns(ctx context.Context, tableName string) (string, []models.TableColumn, error) {
	query, args, err := q.queryBuilder.TableColumns(tableName)
	if err != nil {
		return "", nil, apperr.New(err)
	}
	rows, err := q.db.QueryContext(ctx, query, args...)
	if err != nil {
		return "", nil, apperr.New(err)
	}
	defer closeRows(rows)

	var schema string
	columns := make([]models.TableColumn, 0)
	for rows.Next() {
		var (
			rowSchema    string
			col          models.TableColumn
			defaultValue sql.NullString
		)
		err := rows.Scan(
			&rowSchema,
			&col.OrdinalPosition,
			&col.Name,
			&col.DataType,
			&col.Nullable,
			&defaultValue,
			&col.PrimaryKeyPosition,
			&col.IsUnique,
			&col.AutoIncrement,
			&col.Extra,
			&col.Comment,
		)
		if err != nil {
			return "", nil, apperr.New(err)
		}
		if schema == "" {
			schema = rowSchema
		}
		if defaultValue.Valid {
			val := defaultValue.String
			col.Default = &val
		}
		col.IsPrimaryKey = col.PrimaryKeyPosition > 0
		columns = append(columns, col)
	}
	if err := rows.Err(); err != nil {
		return "", nil, apperr.New(err)
	}
	return schema, columns, nil
}

func (q *Queries) listTableIndexes(ctx context.Context, tableName string) ([]models.TableIndex, error) {
	query, args, err := q.queryBuilder.TableIndexes(tableName)
	if err != nil {
		return nil, apperr.New(err)
	}
	rows, err := q.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, apperr.New(err)
	}
	defer closeRows(rows)

	indexes := make([]models.TableIndex, 0)
	for rows.Next() {
		var (
			name       string
			columnName string
			isUnique   bool
			isPrimary  bool
			indexType  string
			predicate  string
			definition string
		)
		if err := rows.Scan(
			&name,
			&columnName,
			&isUnique,
			&isPrimary,
			&indexType,
			&predicate,
			&definition,
		); err != nil {
			return nil, apperr.New(err)
		}

		if len(indexes) == 0 || indexes[len(indexes)-1].Name != name {
			indexes = append(indexes, models.TableIndex{
				Name:       name,
				Columns:    make([]string, 0),
				IsUnique:   isUnique,
				IsPrimary:  isPrimary,
				Type:       indexType,
				Predicate:  predicate,
				Definition: definition,
			})
		}
		if columnName != "" {
			last := &indexes[len(indexes)-1]
			last.Columns = append(last.Columns, columnName)
		}
	}
	if err := rows.Err(); err != nil {
		return nil, apperr.New(err)
	}
	return indexes, nil
}

func (q *Queries) listTableForeignKeys(ctx context.Context, tableName string) ([]models.TableForeignKey, error) {
	query, args, err := q.queryBuilder.TableForeignKeys(tableName)
	if err != nil {
		return nil, apperr.New(err)
	}
	rows, err := q.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, apperr.New(err)
	}
	defer closeRows(rows)

	foreignKeys := make([]models.TableForeignKey, 0)
	for rows.Next() {
		var (
			name             string
			columnName       string
			referencedSchema string
			referencedTable  string
			referencedColumn string
			onUpdate         string
			onDelete         string
		)
		if err := rows.Scan(
			&name,
			&columnName,
			&referencedSchema,
			&referencedTable,
			&referencedColumn,
			&onUpdate,
			&onDelete,
		); err != nil {
			return nil, apperr.New(err)
		}

		if len(foreignKeys) == 0 || foreignKeys[len(foreignKeys)-1].Name != name {
			foreignKeys = append(foreignKeys, models.TableForeignKey{
				Name:              name,
				Columns:           make([]string, 0),
				ReferencedSchema:  referencedSchema,
				ReferencedTable:   referencedTable,
				ReferencedColumns: make([]string, 0),
				OnUpdate:          onUpdate,
				OnDelete:          onDelete,
			})
		}
		last := &foreignKeys[len(foreignKeys)-1]
		last.Columns = append(last.Columns, columnName)
		if referencedColumn != "" {
			last.ReferencedColumns = append(last.ReferencedColumns, referencedColumn)
		}
	}
	if err := rows.Err(); err != nil {
		return nil, apperr.New(err)
	}
	return foreignKeys, nil
}

func (q *Queries) getTableCreateDefinition(
	ctx context.Context,
	schema string,
	tableName string,
	columns []models.TableColumn,
) (string, string, error) {
	defQuery, err := q.queryBuilder.TableCreateDefinition(tableName)
	if err != nil {
		return "", "", apperr.New(err)
	}

	switch defQuery.Mode {
	case queries.CreateDefinitionSingleRow:
		var definition string
		err := q.db.QueryRowxContext(ctx, defQuery.Query, defQuery.Args...).Scan(&definition)
		if errors.Is(err, sql.ErrNoRows) {
			return "", "", nil
		}
		if err != nil {
			return "", "", apperr.New(err)
		}
		return definition, "", nil
	case queries.CreateDefinitionShowCreate:
		var tableCol, definition string
		err := q.db.QueryRowxContext(ctx, defQuery.Query, defQuery.Args...).Scan(&tableCol, &definition)
		if errors.Is(err, sql.ErrNoRows) {
			return "", "", nil
		}
		if err != nil {
			return "", "", apperr.New(err)
		}
		return definition, "", nil
	case queries.CreateDefinitionConstraints:
		rows, err := q.db.QueryContext(ctx, defQuery.Query, defQuery.Args...)
		if err != nil {
			return "", "", apperr.New(err)
		}
		defer closeRows(rows)

		var pkName string
		constraints := make([]queries.TableConstraint, 0)
		for rows.Next() {
			var constraint queries.TableConstraint
			if err := rows.Scan(&constraint.Name, &constraint.Type, &constraint.Definition); err != nil {
				return "", "", apperr.New(err)
			}
			if constraint.Type == "p" {
				pkName = constraint.Name
			}
			constraints = append(constraints, constraint)
		}
		if err := rows.Err(); err != nil {
			return "", "", apperr.New(err)
		}
		return queries.BuildPostgresCreateTable(schema, tableName, columns, constraints), pkName, nil
	default:
		return "", "", nil
	}
}

func (q *Queries) getTableEngineInfo(ctx context.Context, tableName string) (*models.TableEngineInfo, error) {
	query, args, supported, err := q.queryBuilder.TableEngineInfo(tableName)
	if err != nil {
		return nil, apperr.New(err)
	}
	if !supported {
		return nil, nil
	}

	var (
		info          models.TableEngineInfo
		rowCount      sql.NullInt64
		autoIncrement sql.NullInt64
		dataBytes     sql.NullInt64
		indexBytes    sql.NullInt64
		totalBytes    sql.NullInt64
	)
	err = q.db.QueryRowxContext(ctx, query, args...).Scan(
		&info.Engine,
		&info.Collation,
		&info.Charset,
		&info.Comment,
		&rowCount,
		&autoIncrement,
		&dataBytes,
		&indexBytes,
		&totalBytes,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, apperr.New(err)
	}

	info.RowCount = nullInt64Ptr(rowCount)
	info.AutoIncrement = nullInt64Ptr(autoIncrement)
	info.DataBytes = nullInt64Ptr(dataBytes)
	info.IndexBytes = nullInt64Ptr(indexBytes)
	info.TotalBytes = nullInt64Ptr(totalBytes)

	if isEmptyEngineInfo(info) {
		return nil, nil
	}
	return &info, nil
}

func nullInt64Ptr(value sql.NullInt64) *int64 {
	if !value.Valid {
		return nil
	}
	v := value.Int64
	return &v
}

func isEmptyEngineInfo(info models.TableEngineInfo) bool {
	return info.Engine == "" &&
		info.Collation == "" &&
		info.Charset == "" &&
		info.Comment == "" &&
		info.RowCount == nil &&
		info.AutoIncrement == nil &&
		info.DataBytes == nil &&
		info.IndexBytes == nil &&
		info.TotalBytes == nil
}

func buildPrimaryKey(
	columns []models.TableColumn,
	indexes []models.TableIndex,
	pkName string,
) *models.TablePrimaryKey {
	pkCols := make([]models.TableColumn, 0)
	for _, column := range columns {
		if column.IsPrimaryKey {
			pkCols = append(pkCols, column)
		}
	}
	if len(pkCols) == 0 {
		return nil
	}

	slices.SortFunc(pkCols, func(a, b models.TableColumn) int {
		return cmp.Compare(a.PrimaryKeyPosition, b.PrimaryKeyPosition)
	})

	names := make([]string, len(pkCols))
	for i, column := range pkCols {
		names[i] = column.Name
	}

	resolvedName := pkName
	if resolvedName == "" {
		for _, index := range indexes {
			if index.IsPrimary && !strings.HasPrefix(index.Name, "sqlite_autoindex_") {
				resolvedName = index.Name
				break
			}
		}
	}

	return &models.TablePrimaryKey{
		Name:    resolvedName,
		Columns: names,
	}
}
