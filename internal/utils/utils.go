// Package utils provides utility functions for the rowsql application.
package utils

import (
	"fmt"
	"net/url"
	"os"
	"strings"

	"github.com/biisal/rowsql/configs"
	"github.com/biisal/rowsql/internal/logger"
	"github.com/go-sql-driver/mysql"
)

func ReplaceTildeWithHomeDir(text string) (string, error) {
	if text == "~" || strings.HasPrefix(text, "~/") {
		homeDir, homeErr := os.UserHomeDir()
		if homeErr != nil {
			logger.Error("failed to get user home directory: %s", homeErr)
			return "", homeErr
		}
		text = strings.Replace(text, "~", homeDir, 1)
	}
	return text, nil
}

func isPostgresConnString(connString string) bool {
	return strings.HasPrefix(connString, "postgres://") ||
		strings.HasPrefix(connString, "postgresql://") ||
		strings.Contains(connString, "host=") && strings.Contains(connString, "dbname=")
}

func isSQLiteConnString(connString string) bool {
	return strings.HasPrefix(connString, "sqlite://") ||
		strings.HasPrefix(connString, "file:") ||
		strings.HasSuffix(connString, ".db") ||
		strings.HasSuffix(connString, ".sqlite") ||
		strings.HasSuffix(connString, ".sqlite3") ||
		connString == ":memory:"
}

func isMySQLConnString(connString string) bool {
	return strings.HasPrefix(connString, "mysql://") ||
		strings.Contains(connString, "tcp(") ||
		strings.Contains(connString, "parseTime=")
}

func DetectDriver(connectionString *string) (configs.Driver, error) {
	original := *connectionString
	if original == "" {
		return "", fmt.Errorf("connection string is empty")
	}

	lower := strings.ToLower(original)

	switch {
	case isPostgresConnString(lower):
		return configs.DriverPostgres, nil

	case isMySQLConnString(lower):
		dsn, err := normalizeMySQLDSN(original)
		if err != nil {
			return "", err
		}
		*connectionString = dsn
		return configs.DriverMySQL, nil

	case isSQLiteConnString(lower):
		path, err := ReplaceTildeWithHomeDir(strings.TrimPrefix(original, sqliteURLPrefix))
		if err != nil {
			return "", err
		}
		*connectionString = path
		return configs.DriverSQLite, nil

	default:
		err := fmt.Errorf("unable to detect driver from connection string! Make sure your connection string is correct")
		logger.Errorln(err)
		return "", err
	}
}

const (
	sqliteURLPrefix = "sqlite://"
	mysqlURLPrefix  = "mysql://"
)

func normalizeMySQLDSN(connectionString string) (string, error) {
	if !strings.HasPrefix(strings.ToLower(connectionString), mysqlURLPrefix) {
		return withParseTime(connectionString)
	}

	parsedURL, err := url.Parse(connectionString)
	if err != nil {
		return "", fmt.Errorf("invalid mysql connection url: %w", err)
	}

	config := mysql.NewConfig()
	config.Net = "tcp"
	config.Addr = parsedURL.Host
	if !strings.Contains(config.Addr, ":") {
		config.Addr += ":3306"
	}
	config.DBName = strings.TrimPrefix(parsedURL.Path, "/")
	if parsedURL.User != nil {
		config.User = parsedURL.User.Username()
		config.Passwd, _ = parsedURL.User.Password()
	}
	config.Params = map[string]string{}
	for key, values := range parsedURL.Query() {
		config.Params[key] = values[0]
	}
	config.ParseTime = true
	return config.FormatDSN(), nil
}

func withParseTime(dsn string) (string, error) {
	config, err := mysql.ParseDSN(dsn)
	if err != nil {
		return "", fmt.Errorf("invalid mysql connection string: %w", err)
	}
	config.ParseTime = true
	return config.FormatDSN(), nil
}

const (
	textInput     = "text"
	selectInput   = "select"
	checkboxInput = "checkbox"
	textAreaInput = "textarea"
	numberInput   = "number"
	jsonInput     = "json"
)

func GetInputType(dbType string) string {
	lowerType := strings.TrimSpace(strings.ToLower(dbType))
	if strings.HasSuffix(lowerType, "[]") {
		return textAreaInput
	}
	if idx := strings.Index(lowerType, "("); idx != -1 {
		lowerType = strings.TrimSpace(lowerType[:idx])
	}
	lowerType = strings.TrimSpace(strings.TrimSuffix(lowerType, " zerofill"))
	lowerType = strings.TrimSpace(strings.TrimSuffix(lowerType, " unsigned"))

	switch lowerType {
	case "json", "jsonb":
		return jsonInput
	case "bool", "boolean":
		return checkboxInput
	case "enum", "set":
		return selectInput
	case "tinyint", "smallint", "mediumint", "int", "integer", "int2", "int4", "int8", "bigint",
		"unsigned big int", "decimal", "dec", "numeric", "real", "float", "float4", "float8",
		"double", "double precision", "smallserial", "serial", "serial2", "serial4", "serial8",
		"bigserial", "money", "year":
		return numberInput
	case "text", "tinytext", "mediumtext", "longtext", "clob", "xml",
		"bytea", "blob", "tinyblob", "mediumblob", "longblob", "binary", "varbinary":
		return textAreaInput
	default:
		return textInput
	}
}
