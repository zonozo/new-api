package router

import (
	"embed"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

//go:embed web/dist
var testWebAssets embed.FS

func TestServeInfiniteCanvasEntryAvoidsDirectoryRedirectLoop(t *testing.T) {
	gin.SetMode(gin.TestMode)
	indexPage := []byte("<html><body>canvas</body></html>")
	engine := gin.New()
	serveCanvasIndex := serveInfiniteCanvasIndex(indexPage)
	engine.GET("/infinite-canvas", serveCanvasIndex)
	engine.GET("/infinite-canvas/", serveCanvasIndex)
	engine.GET("/infinite-canvas/index.html", serveCanvasIndex)

	for _, path := range []string{
		"/infinite-canvas",
		"/infinite-canvas/",
		"/infinite-canvas/index.html",
	} {
		t.Run(path, func(t *testing.T) {
			recorder := httptest.NewRecorder()
			request := httptest.NewRequest(http.MethodGet, path, nil)
			engine.ServeHTTP(recorder, request)

			require.Equal(t, http.StatusOK, recorder.Code)
			assert.Empty(t, recorder.Header().Get("Location"))
			assert.Equal(t, "no-cache", recorder.Header().Get("Cache-Control"))
			assert.Equal(t, string(indexPage), recorder.Body.String())
		})
	}
}

func TestMissingAPIReferenceAssetDoesNotReceiveSPAShell(t *testing.T) {
	gin.SetMode(gin.TestMode)
	engine := gin.New()
	SetWebRouter(engine, WebAssets{
		BuildFS:   testWebAssets,
		IndexPage: []byte("<html><body>spa shell</body></html>"),
	})

	recorder := httptest.NewRecorder()
	request := httptest.NewRequest(http.MethodGet, "/docs/api-reference/missing.txt", nil)
	engine.ServeHTTP(recorder, request)

	require.Equal(t, http.StatusNotFound, recorder.Code)
	assert.NotContains(t, recorder.Body.String(), "spa shell")
}
