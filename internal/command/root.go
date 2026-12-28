package command

import (
	"fmt"
	"os"

	"github.com/biisal/rowsql/internal/server"
	"github.com/fatih/color"
	"github.com/spf13/cobra"
)

func Execute(ver string) error {
	if ver == "" {
		ver = "dev"
	}

	var envPath string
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
			return server.Run(server.Options{
				Command: os.Args[0],
				Version: ver,
				EnvPath: envPath,
				DevMode: devMode,
			})
		},
		
	}

	cmd.SetVersionTemplate("rowsql version {{.Version}}\n")

	envUsage := color.CyanString("Path to the environment file (e.g. rowsql --env=./.env)")
	devUsage := "Run in development mode: uses the first connection in the config and skips the session token"
	cmd.Flags().StringVarP(&envPath, "env", "e", "", envUsage)
	cmd.Flags().BoolVarP(&devMode, "dev", "d", false, devUsage)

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
