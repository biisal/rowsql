// Package configs contains the configuration for the application
package configs

import (
	"os"
	"path/filepath"
)

type Driver string

const (
	DriverPostgres  Driver = "pgx"
	DriverMySQL     Driver = "mysql"
	DriverSQLite    Driver = "sqlite"
	EnvDevelopment  string = "development"
	EnvProduction   string = "production"
	DefaultHost     string = "127.0.0.1"
	DefaultPort     int    = 8080
	MinItemsPerPage int    = 5
	MaxItemsPerPage int    = 10
)

type SavedConnection struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	DBString string `json:"db_string"`
	Default  bool   `json:"default,omitempty"`
}

type AppConfig struct {
	Host              string            `json:"host"`
	Port              int               `json:"port"`
	Env               string            `json:"env,omitempty"`
	DisableAutoUpdate bool              `json:"disable_auto_update,omitempty"`
	MaxItemsPerPage   int               `json:"max_items_per_page,omitempty"`
	MinItemsPerPage   int               `json:"min_items_per_page,omitempty"`
	LogFilePath       string            `json:"log_file_path,omitempty"`
	Connections       []SavedConnection `json:"connections"`
}

func DefaultAppConfig() AppConfig {
	userHome, _ := os.UserHomeDir()
	return AppConfig{
		Host:            DefaultHost,
		Port:            DefaultPort,
		Env:             EnvProduction,
		MaxItemsPerPage: MaxItemsPerPage,
		MinItemsPerPage: MinItemsPerPage,
		LogFilePath:     filepath.Join(userHome, ".rowsql", "rowsql.log"),
		Connections:     []SavedConnection{},
	}
}

func ApplyDefaults(cfg *AppConfig) {
	if cfg.Host == "" {
		cfg.Host = DefaultHost
	}
	if cfg.Port <= 0 {
		cfg.Port = DefaultPort
	}
	if cfg.Env == "" {
		cfg.Env = EnvProduction
	}
	if cfg.LogFilePath == "" {
		userHome, _ := os.UserHomeDir()
		cfg.LogFilePath = filepath.Join(userHome, ".rowsql", "rowsql.log")
	}
	if cfg.MaxItemsPerPage <= 0 {
		cfg.MaxItemsPerPage = MaxItemsPerPage
	}
	if cfg.MinItemsPerPage <= 0 {
		cfg.MinItemsPerPage = MinItemsPerPage
	}
	if cfg.Connections == nil {
		cfg.Connections = []SavedConnection{}
	}
}

func StartupTarget(conns []SavedConnection) (*SavedConnection, bool) {
	for i := range conns {
		if conns[i].Default {
			target := conns[i]
			return &target, true
		}
	}
	if len(conns) == 1 {
		target := conns[0]
		return &target, true
	}
	return nil, false
}
