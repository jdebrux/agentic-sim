package api

import (
	"io/fs"
	"net/http"
	"strings"

	"github.com/jdebrux/agentic-sim/web"
)

// notBuiltPage is served at /ui/ when the binary was compiled without a
// built viewer (web/viewer/dist only holds its .gitkeep placeholder).
const notBuiltPage = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>agentic-sim viewer not built</title></head>
<body><h1>agentic-sim viewer not built</h1>
<p>This simserver binary was compiled without the web viewer. Build it, then rebuild simserver:</p>
<pre>cd web/viewer &amp;&amp; pnpm install &amp;&amp; pnpm build
go build -o ./bin/simserver ./cmd/simserver</pre>
<p>For development, run <code>pnpm dev</code> in web/viewer instead.</p></body></html>
`

// registerUI mounts the embedded viewer at /ui/. A bare /ui redirects to
// /ui/ so the viewer's relative asset paths resolve.
func registerUI(mux *http.ServeMux) {
	mux.Handle("/ui/", http.StripPrefix("/ui/", uiHandler(web.Assets())))
	mux.HandleFunc("/ui", func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, "/ui/", http.StatusMovedPermanently)
	})
}

// uiHandler serves a built viewer from fsys. Vite fingerprints everything
// under assets/, so those files are cached forever; index.html must always be
// revalidated so a new deploy is picked up immediately.
func uiHandler(fsys fs.FS) http.Handler {
	if !web.Built(fsys) {
		return http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Header().Set("Cache-Control", "no-store")
			w.WriteHeader(http.StatusServiceUnavailable)
			_, _ = w.Write([]byte(notBuiltPage))
		})
	}
	files := http.FileServerFS(fsys)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.URL.Path, "assets/") {
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		} else {
			w.Header().Set("Cache-Control", "no-cache")
		}
		files.ServeHTTP(w, r)
	})
}
