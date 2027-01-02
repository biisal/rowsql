package queries

import (
	"strings"

	"github.com/biisal/rowsql/internal/apperr"
	"github.com/biisal/rowsql/internal/database/models"
	"github.com/biisal/rowsql/internal/database/sqlb"
)

type CreateDefinitionMode int

const (
	CreateDefinitionSingleRow CreateDefinitionMode = iota
	CreateDefinitionShowCreate
	CreateDefinitionConstraints
)

type CreateDefinitionQuery struct {
	Mode  CreateDefinitionMode
	Query string
	Args  []any
}

type TableConstraint struct {
	Name       string
	Type       string
	Definition string
}

func BuildPostgresCreateTable(
	schema string,
	tableName string,
	columns []models.TableColumn,
	constraints []TableConstraint,
) string {
	quote := func(identifier string) string {
		return sqlb.QuoteWith(identifier, `"`)
	}

	target := quote(tableName)
	if schema != "" {
		target = quote(schema) + "." + target
	}

	entries := make([]string, 0, len(columns)+len(constraints))
	for _, column := range columns {
		var line strings.Builder
		line.WriteString("    ")
		line.WriteString(quote(column.Name))
		line.WriteByte(' ')
		line.WriteString(column.DataType)
		if !column.Nullable {
			line.WriteString(" NOT NULL")
		}
		if column.Extra != "" {
			line.WriteByte(' ')
			line.WriteString(column.Extra)
		} else if column.Default != nil {
			line.WriteString(" DEFAULT ")
			line.WriteString(*column.Default)
		}
		entries = append(entries, line.String())
	}

	for _, constraint := range constraints {
		entries = append(
			entries,
			"    CONSTRAINT "+quote(constraint.Name)+" "+constraint.Definition,
		)
	}

	return "CREATE TABLE " + target + " (\n" + strings.Join(entries, ",\n") + "\n);"
}

func (b *builder) TableColumns(tableName string) (string, []any, error) {
	if err := validateName(tableName, apperr.ErrorEmptyTableName); err != nil {
		return "", nil, err
	}
	query, args := b.dialect.TableColumns(tableName)
	return query, args, nil
}

func (b *builder) TableIndexes(tableName string) (string, []any, error) {
	if err := validateName(tableName, apperr.ErrorEmptyTableName); err != nil {
		return "", nil, err
	}
	query, args := b.dialect.TableIndexes(tableName)
	return query, args, nil
}

func (b *builder) TableForeignKeys(tableName string) (string, []any, error) {
	if err := validateName(tableName, apperr.ErrorEmptyTableName); err != nil {
		return "", nil, err
	}
	query, args := b.dialect.TableForeignKeys(tableName)
	return query, args, nil
}

func (b *builder) TableCreateDefinition(tableName string) (CreateDefinitionQuery, error) {
	if err := validateName(tableName, apperr.ErrorEmptyTableName); err != nil {
		return CreateDefinitionQuery{}, err
	}
	return b.dialect.TableCreateDefinition(tableName), nil
}

func (b *builder) TableEngineInfo(tableName string) (string, []any, bool, error) {
	if err := validateName(tableName, apperr.ErrorEmptyTableName); err != nil {
		return "", nil, false, err
	}
	query, args, supported := b.dialect.TableEngineInfo(tableName)
	return query, args, supported, nil
}
