package queries

import (
	"fmt"
	"strconv"
	"strings"

	"github.com/biisal/rowsql/internal/apperr"
	"github.com/biisal/rowsql/internal/database/models"
)

func (b *builder) CreateTable(tableName string, columns []models.ColValue) (string, error) {
	if err := validateName(tableName, apperr.ErrorEmptyTableName); err != nil {
		return "", err
	}

	active := make([]models.ColValue, 0, len(columns))
	var pkColumns []string
	for _, column := range columns {
		if strings.TrimSpace(column.ColumnName) == "" {
			continue
		}
		active = append(active, column)
		if column.ColumnType.IsPk {
			pkColumns = append(pkColumns, b.dialect.QuoteIdentifier(column.ColumnName))
		}
	}
	if len(active) == 0 {
		return "", apperr.ErrorNoColumnsInArgs
	}

	compositePK := len(pkColumns) > 1
	definitions := make([]string, 0, len(active)+1)
	for _, column := range active {
		definition, err := b.columnDefinition(column, compositePK)
		if err != nil {
			return "", err
		}
		definitions = append(definitions, definition)
	}
	if compositePK {
		definitions = append(definitions, "PRIMARY KEY ("+strings.Join(pkColumns, ", ")+")")
	}

	query, _ := b.statement().Raw("CREATE TABLE ").Identifier(tableName).
		Raw(" (" + strings.Join(definitions, ", ") + ")").Build()
	return query, nil
}

func (b *builder) columnDefinition(column models.ColValue, compositePK bool) (string, error) {
	dataType := strings.TrimSpace(column.ColumnType.DataType)
	if !isWholeClause(dataType) {
		return "", apperr.ErrorUnsupportedDataType
	}

	var definition strings.Builder
	fmt.Fprintf(&definition, "%s %s", b.dialect.QuoteIdentifier(column.ColumnName), dataType)
	if column.ColumnType.IsUnique {
		definition.WriteString(" UNIQUE")
	}
	if !column.ColumnType.IsNull || column.ColumnType.IsPk {
		definition.WriteString(" NOT NULL")
	}
	if column.ColumnType.IsPk && !compositePK {
		definition.WriteString(" PRIMARY KEY")
	}
	if column.ColumnType.HasAutoIncrement {
		definition.WriteString(b.dialect.AutoIncrementClause())
	}

	if hasNonEmptyDefault(column.DefaultValue) {
		literal, err := defaultLiteral(column.DefaultValue)
		if err != nil {
			return "", err
		}
		fmt.Fprintf(&definition, " DEFAULT %s", literal)
	}
	return definition.String(), nil
}

func scanQuoted(text string, start int, quote byte) int {
	for i := start + 1; i < len(text); i++ {
		if text[i] != quote {
			continue
		}
		if i+1 < len(text) && text[i+1] == quote {
			i++
			continue
		}
		return i
	}
	return -1
}

func isWholeClause(text string) bool {
	trimmed := strings.TrimSpace(text)
	if trimmed == "" || strings.ContainsRune(trimmed, 0) {
		return false
	}
	depth := 0
	for i := 0; i < len(trimmed); i++ {
		ch := trimmed[i]
		switch ch {
		case '\'', '"', '`':
			end := scanQuoted(trimmed, i, ch)
			if end == -1 {
				return false
			}
			i = end
		case '(':
			depth++
		case ')':
			depth--
			if depth < 0 {
				return false
			}
		case ';':
			return false
		case ',':
			if depth == 0 {
				return false
			}
		case '-':
			if i+1 < len(trimmed) && trimmed[i+1] == '-' {
				return false
			}
		case '/':
			if i+1 < len(trimmed) && trimmed[i+1] == '*' {
				return false
			}
		}
	}
	return depth == 0
}

func hasNonEmptyDefault(value any) bool {
	if value == nil {
		return false
	}
	if text, ok := value.(string); ok {
		return strings.TrimSpace(text) != ""
	}
	return true
}

func defaultLiteral(value any) (string, error) {
	switch typed := value.(type) {
	case string:
		trimmed := strings.TrimSpace(typed)
		if !isWholeClause(trimmed) {
			return "", apperr.ErrorUnsupportedDefault
		}
		return trimmed, nil
	case bool:
		return strconv.FormatBool(typed), nil
	case float64:
		return strconv.FormatFloat(typed, 'f', -1, 64), nil
	case int:
		return strconv.Itoa(typed), nil
	case int64:
		return strconv.FormatInt(typed, 10), nil
	default:
		return "", apperr.ErrorUnsupportedDefault
	}
}
