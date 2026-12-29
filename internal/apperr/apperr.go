// Package apperr contains error constants and functions for the application.
package apperr

import (
	"errors"
	"path/filepath"
	"runtime"
	"strconv"
)

var (
	ErrorInvalidColumn            = errors.New("invalid column name")
	ErrorInvalidDriver            = errors.New("invalid driver provided")
	ErrorEmptyTableName           = errors.New("table name cannot be empty")
	ErrorInvalidTableName         = errors.New("invalid table name")
	ErrorInvalidPagination        = errors.New("invalid limit or offset, limit must be > 0 and offset must be >= 0")
	ErrorNoValuesProvided         = errors.New("no values provided")
	ErrorDuplicateColumn          = errors.New("duplicate column name")
	ErrorInvalidJSON              = errors.New("invalid JSON")
	ErrorNoColumnsInArgs          = errors.New("no colums in args")
	ErrorInvalidAutoIncrement     = errors.New("auto-increment can only be set on primary key columns")
	ErrorPhysicalRowIDUnsupported = errors.New("this database has no physical row id")
	ErrorRowNotFound              = errors.New("row not found, it may have been changed or deleted")
	ErrorInvalidCreateTableName   = errors.New("invalid table name! Only alphanumeric and _ are allowed")
	ErrorUnsupportedDataType      = errors.New("unsupported data type for this database")
	ErrorUnsupportedDefault       = errors.New("unsupported default value")
	ErrorVerificationFailed       = errors.New("failed to verify")
	ErrorNoActiveConnection       = errors.New("no active database connection")
	ErrorConnectionNotFound       = errors.New("connection not found")
	ErrorInvalidConnection        = errors.New("invalid connection configuration")
	ErrorInvalidJSONFile          = errors.New("invalid json file: fix config.json")
)

func ErrorLimitTooLarge(max int) error {
	return errors.New("limit cannot be greater than " + strconv.Itoa(max))
}

type SourceFile struct {
	Name     string
	LineInfo string
}

type AppErr struct {
	SvcErr     error
	Cause      error
	SourceFile SourceFile
}

var _ error = AppErr{}

func (ap AppErr) Error() string {
	if ap.Cause != nil {
		return ap.Cause.Error()
	}
	if ap.SvcErr != nil {
		return ap.SvcErr.Error()
	}
	return ""
}

func (ap AppErr) Unwrap() []error {
	return []error{ap.SvcErr, ap.Cause}
}

func NewAppErr(svcErr, cause error) AppErr {
	return newAppErrAtCaller(svcErr, cause, 2)
}

func New(cause error) AppErr {
	return newAppErrAtCaller(nil, cause, 2)
}

func newAppErrAtCaller(svcErr, cause error, skip int) AppErr {
	var source SourceFile
	if _, file, line, ok := runtime.Caller(skip); ok {
		source = SourceFile{
			Name:     filepath.Base(file),
			LineInfo: strconv.Itoa(line),
		}
	}
	return AppErr{
		SvcErr:     svcErr,
		Cause:      cause,
		SourceFile: source,
	}
}
