package main

import (
	"os"

	"github.com/biisal/rowsql/internal/command"
)

var version = "dev"

func main() {
	if err := command.Execute(version); err != nil {
		os.Exit(1)
	}
}
