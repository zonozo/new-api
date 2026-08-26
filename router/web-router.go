package router

import (
	"embed"
	"net/http"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/controller"
	"github.com/QuantumNous/new-api/middleware"
	"github.com/gin-contrib/gzip"
	"github.com/gin-contrib/static"
	"github.com/gin-gonic/gin"
)

// WebAssets holds the embedded dashboard frontend assets.
type WebAssets struct {
	BuildFS   embed.FS
	IndexPage []byte
}

func SetWebRouter(router *gin.Engine, assets WebAssets) {
	frontendFS := common.EmbedFolder(assets.BuildFS, "web/dist")
	canvasIndexPage, err := assets.BuildFS.ReadFile("web/dist/infinite-canvas/index.html")
	if err != nil {
		panic(err)
	}

	router.Use(gzip.Gzip(gzip.DefaultCompression))
	router.Use(middleware.GlobalWebRateLimit())
	router.Use(middleware.Cache())
	serveCanvasIndex := serveInfiniteCanvasIndex(canvasIndexPage)
	router.GET("/infinite-canvas", serveCanvasIndex)
	router.GET("/infinite-canvas/", serveCanvasIndex)
	router.GET("/infinite-canvas/index.html", serveCanvasIndex)
	router.Use(static.Serve("/", frontendFS))
	router.NoRoute(func(c *gin.Context) {
		c.Set(middleware.RouteTagKey, "web")
		requestPath := c.Request.URL.Path
		if strings.HasPrefix(requestPath, "/v1") || strings.HasPrefix(requestPath, "/api") || strings.HasPrefix(requestPath, "/assets") {
			controller.RelayNotFound(c)
			return
		}
		// API reference documents are bundled into the docs page. Never serve the
		// SPA shell for a missing legacy document asset: callers would parse the
		// returned HTML as markdown and show the same page for every entry.
		if isAPIReferenceAssetPath(requestPath) {
			c.Status(http.StatusNotFound)
			return
		}
		c.Header("Cache-Control", "no-cache")
		c.Data(http.StatusOK, "text/html; charset=utf-8", assets.IndexPage)
	})
}

func isAPIReferenceAssetPath(path string) bool {
	return path == "/docs/api-reference" || strings.HasPrefix(path, "/docs/api-reference/")
}

func serveInfiniteCanvasIndex(indexPage []byte) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("Cache-Control", "no-cache")
		c.Data(http.StatusOK, "text/html; charset=utf-8", indexPage)
	}
}
