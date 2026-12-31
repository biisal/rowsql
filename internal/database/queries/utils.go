package queries

import (
	"fmt"
	"regexp"
	"strconv"
	"strings"

	"github.com/biisal/rowsql/internal/apperr"
	"github.com/biisal/rowsql/internal/database/models"
	"github.com/biisal/rowsql/internal/database/sqlb"
)

var (
	validTableName         = regexp.MustCompile(`^[A-Za-z_][A-Za-z0-9_]*$`)
	numericLiteralPattern  = regexp.MustCompile(`^-?(?:0|[1-9]\d*)(?:\.\d+)?$`)
	functionDefaultPattern = regexp.MustCompile(`^[A-Za-z_][A-Za-z0-9_]*\(.*\)$`)
)

var defaultExpressions = map[string]bool{
	"CURRENT_TIMESTAMP": true,
	"CURRENT_DATE":      true,
	"CURRENT_TIME":      true,
	"NULL":              true,
	"TRUE":              true,
	"FALSE":             true,
}

var numericBaseTypes = map[string]bool{
	"TINYINT": true, "SMALLINT": true, "MEDIUMINT": true,
	"INT": true, "INTEGER": true, "INT2": true, "INT4": true, "INT8": true, "BIGINT": true,
	"SMALLSERIAL": true, "SERIAL": true, "SERIAL2": true, "SERIAL4": true, "SERIAL8": true, "BIGSERIAL": true,
	"DECIMAL": true, "DEC": true, "NUMERIC": true,
	"REAL": true, "FLOAT": true, "FLOAT4": true, "FLOAT8": true, "DOUBLE": true,
	"MONEY": true, "YEAR": true,
}

func (b *builder) CreateTable(tableName string, columns []models.ColValue) (string, error) {
	if !validTableName.MatchString(tableName) {
		return "", apperr.ErrorInvalidCreateTableName
	}

	active := make([]models.ColValue, 0, len(columns))
	var pkColumns []string
	autoIncCount := 0
	for _, column := range columns {
		if strings.TrimSpace(column.ColumnName) == "" {
			continue
		}
		active = append(active, column)
		if column.ColumnType.IsPk {
			pkColumns = append(pkColumns, b.dialect.QuoteIdentifier(column.ColumnName))
		}
		if column.ColumnType.HasAutoIncrement {
			autoIncCount++
		}
	}
	if len(active) == 0 {
		return "", apperr.ErrorNoColumnsInArgs
	}
	if err := rejectDuplicateColumns(active); err != nil {
		return "", err
	}
	if autoIncCount > 1 {
		return "", apperr.ErrorInvalidAutoIncrement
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

	typeName := dataType
	autoIncrementSuffix := ""
	if column.ColumnType.HasAutoIncrement {
		if !column.ColumnType.IsPk || hasNonEmptyDefault(column.DefaultValue) {
			return "", apperr.ErrorInvalidAutoIncrement
		}
		var err error
		typeName, autoIncrementSuffix, err = b.dialect.ApplyAutoIncrement(dataType, compositePK)
		if err != nil {
			return "", err
		}
	}

	var definition strings.Builder
	fmt.Fprintf(&definition, "%s %s", b.dialect.QuoteIdentifier(column.ColumnName), typeName)
	if column.ColumnType.IsUnique {
		definition.WriteString(" UNIQUE")
	}
	if !column.ColumnType.IsNull || column.ColumnType.IsPk {
		definition.WriteString(" NOT NULL")
	}
	if column.ColumnType.IsPk && !compositePK {
		definition.WriteString(" PRIMARY KEY")
	}
	definition.WriteString(autoIncrementSuffix)

	if hasNonEmptyDefault(column.DefaultValue) {
		literal, err := defaultLiteral(column.DefaultValue, typeName)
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

func isSingleQuotedLiteral(text string) bool {
	return len(text) >= 2 && text[0] == '\'' && scanQuoted(text, 0, '\'') == len(text)-1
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

func baseTypeName(typeExpr string) string {
	trimmed := strings.TrimSpace(typeExpr)
	if idx := strings.IndexAny(trimmed, "(["); idx != -1 {
		trimmed = trimmed[:idx]
	}
	fields := strings.Fields(trimmed)
	if len(fields) == 0 {
		return ""
	}
	return strings.ToUpper(fields[0])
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

func defaultLiteral(value any, columnType string) (string, error) {
	switch typed := value.(type) {
	case string:
		trimmed := strings.TrimSpace(typed)
		if defaultExpressions[strings.ToUpper(trimmed)] {
			return strings.ToUpper(trimmed), nil
		}
		if isSingleQuotedLiteral(trimmed) {
			return trimmed, nil
		}
		if functionDefaultPattern.MatchString(trimmed) && isWholeClause(trimmed) {
			return trimmed, nil
		}
		if numericLiteralPattern.MatchString(trimmed) && numericBaseTypes[baseTypeName(columnType)] {
			return trimmed, nil
		}
		return sqlb.QuoteStringLiteral(typed), nil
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
