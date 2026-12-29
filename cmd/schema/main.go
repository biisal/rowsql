package main

import (
	"encoding/json"
	"net/http"
	"os"

	"github.com/biisal/rowsql/internal/logger"
	"github.com/biisal/rowsql/internal/router"
)

func main() {
	mux := http.NewServeMux()

	api := router.NewAPI(mux)
	router.RegisterRoutes(api, router.DBHandler{})
	router.RegisterConnectionRoutes(api, router.ConnectionHandler{})

	b, err := json.MarshalIndent(api.OpenAPI(), "", "\t")
	if err != nil {
		panic(err)
	}
	logger.Info("Creating openapi.json in ./frontend/ ")
	if err = os.WriteFile("frontend/openapi.json", b, 0o600); err != nil {
		panic(err)
	}
	logger.Info("Done")
}
