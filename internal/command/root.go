package command

import (
	"errors"
	"fmt"
	"os"

	"github.com/biisal/rowsql/internal/server"
	"github.com/spf13/cobra"
)

func Execute(ver string) error {
	if ver == "" {
		ver = "dev"
	}

	var configPath string
	var envPath string
	var host string
	var port int
	var devMode bool

	cmd := &cobra.Command{
		Use:     "rowsql",
		Short:   "View and manage SQLite, MySQL, and PostgreSQL databases in your browser",
		Version: ver,
		Args:    cobra.NoArgs,
		CompletionOptions: cobra.CompletionOptions{
			HiddenDefaultCmd: true,
		},
		RunE: func(cmd *cobra.Command, _ []string) error {
			cmd.SilenceUsage = true
			if cmd.Flags().Changed("config") && cmd.Flags().Changed("env") {
				return errors.New("cannot specify both --config and --env")
			}
			resolvedConfigPath := configPath
			if resolvedConfigPath == "" {
				resolvedConfigPath = envPath
			}
			return server.Run(server.Options{
				Command:    os.Args[0],
				Version:    ver,
				ConfigPath: resolvedConfigPath,
				Host:       host,
				HostSet:    cmd.Flags().Changed("host"),
				Port:       port,
				PortSet:    cmd.Flags().Changed("port"),
				DevMode:    devMode,
			})
		},
	}

	cmd.SetVersionTemplate("rowsql version {{.Version}}\n")

	cmd.Flags().StringVarP(
		&configPath,
		"config",
		"c",
		"",
		"Path to the config.json file (default ~/.rowsql/config.json)",
	)
	cmd.Flags().StringVarP(&envPath, "env", "e", "", "Alias for --config")
	cmd.Flags().StringVar(&host, "host", "", "Override the server bind host from config.json")
	cmd.Flags().IntVar(&port, "port", 0, "Override the server listen port from config.json")
	cmd.Flags().BoolVarP(
		&devMode,
		"dev",
		"d",
		false,
		"Run in development mode: skips the session token and enables debug logging",
	)

	cmd.AddCommand(&cobra.Command{
		Use:   "version",
		Short: "Print the version of rowsql",
		Args:  cobra.NoArgs,
		RunE: func(cmd *cobra.Command, _ []string) error {
			_, err := fmt.Fprintf(cmd.OutOrStdout(), "rowsql version %s\n", ver)
			return err
		},
	})

	return cmd.Execute()
}
