package api

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"testing"
	"testing/fstest"
)

// builtViewer stands in for web/viewer/dist after `pnpm build`, so these
// tests don't depend on whether the real viewer has been built locally.
var builtViewer = fstest.MapFS{
	"index.html":           {Data: []byte(`<!doctype html><title>agentic-sim viewer</title>`)},
	"assets/index-abc1.js": {Data: []byte(`console.log("viewer")`)},
}

func serveUI(t *testing.T, h http.Handler, path string) *httptest.ResponseRecorder {
	t.Helper()
	rec := httptest.NewRecorder()
	http.StripPrefix("/ui/", h).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, path, nil))
	return rec
}

func TestUI_ServesBuiltIndex(t *testing.T) {
	rec := serveUI(t, uiHandler(builtViewer), "/ui/")

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	if ct := rec.Header().Get("Content-Type"); ct != "text/html; charset=utf-8" {
		t.Fatalf("expected text/html content type, got %s", ct)
	}
	if cc := rec.Header().Get("Cache-Control"); cc != "no-cache" {
		t.Fatalf("index.html must be revalidated, got Cache-Control %q", cc)
	}
	if !bytes.Contains(rec.Body.Bytes(), []byte("agentic-sim viewer")) {
		t.Fatalf("expected index.html body, got %s", rec.Body.String())
	}
}

func TestUI_FingerprintedAssetsAreImmutable(t *testing.T) {
	rec := serveUI(t, uiHandler(builtViewer), "/ui/assets/index-abc1.js")

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	if cc := rec.Header().Get("Cache-Control"); cc != "public, max-age=31536000, immutable" {
		t.Fatalf("expected immutable caching for fingerprinted asset, got %q", cc)
	}
}

func TestUI_UnknownAssetNotFound(t *testing.T) {
	rec := serveUI(t, uiHandler(builtViewer), "/ui/nope.js")

	if rec.Code != http.StatusNotFound {
		t.Fatalf("expected 404, got %d", rec.Code)
	}
}

func TestUI_NotBuiltServesInstructions(t *testing.T) {
	rec := serveUI(t, uiHandler(fstest.MapFS{".gitkeep": {}}), "/ui/")

	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("expected 503, got %d", rec.Code)
	}
	if !bytes.Contains(rec.Body.Bytes(), []byte("pnpm build")) {
		t.Fatalf("expected build instructions, got %s", rec.Body.String())
	}
}

// TestUI_EmbedWiring guards the go:embed wiring through the real Handler:
// /ui/ must answer with HTML whether or not the viewer was built before
// `go test` ran (200 with the viewer, 503 with build instructions).
func TestUI_EmbedWiring(t *testing.T) {
	mux := http.NewServeMux()
	newTestHandler(&stubManager{}).Register(mux)

	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/ui/", nil))

	if rec.Code != http.StatusOK && rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("expected 200 or 503, got %d", rec.Code)
	}
	if ct := rec.Header().Get("Content-Type"); ct != "text/html; charset=utf-8" {
		t.Fatalf("expected text/html content type, got %s", ct)
	}
}

func TestUI_BareRedirectsToTrailingSlash(t *testing.T) {
	mux := http.NewServeMux()
	newTestHandler(&stubManager{}).Register(mux)

	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/ui", nil))

	if rec.Code != http.StatusMovedPermanently {
		t.Fatalf("expected 301, got %d", rec.Code)
	}
	if loc := rec.Header().Get("Location"); loc != "/ui/" {
		t.Fatalf("expected redirect to /ui/, got %s", loc)
	}
}
