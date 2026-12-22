// Package web embeds the browser viewer served by simserver at /ui/.
//
// The viewer is a Vite + React + PixiJS app in web/viewer; `pnpm build` writes
// it to web/viewer/dist. Only dist/.gitkeep is committed, so `go build` and
// `go test` always succeed without Node: a binary built before the viewer
// serves a "not built" page at /ui/ instead (see Built).
package web

import (
	"embed"
	"io/fs"
)

//go:embed all:viewer/dist
var dist embed.FS

// Assets returns the built viewer's file tree, rooted at dist/ (so paths like
// "index.html" resolve directly).
func Assets() fs.FS {
	sub, err := fs.Sub(dist, "viewer/dist")
	if err != nil {
		panic(err)
	}
	return sub
}

// Built reports whether fsys contains a built viewer (an index.html).
func Built(fsys fs.FS) bool {
	_, err := fs.Stat(fsys, "index.html")
	return err == nil
}
