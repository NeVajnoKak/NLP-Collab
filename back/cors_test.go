package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestCORS(t *testing.T) {
	h := corsHandler(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(200) }), "https://threatbrief.mercy.science/, http://localhost:3000")
	for _, tc := range []struct {
		method, origin string
		status         int
		allow          string
	}{
		{"GET", "https://threatbrief.mercy.science", 200, "https://threatbrief.mercy.science"},
		{"OPTIONS", "https://threatbrief.mercy.science", 204, "https://threatbrief.mercy.science"},
		{"GET", "http://localhost:3000", 200, "http://localhost:3000"},
		{"GET", "https://threatbrief.mercy.science.evil.example", 403, ""},
		{"OPTIONS", "https://evil.example", 403, ""},
		{"GET", "", 200, ""},
	} {
		r := httptest.NewRequest(tc.method, "/health", nil)
		if tc.origin != "" {
			r.Header.Set("Origin", tc.origin)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != tc.status || w.Header().Get("Access-Control-Allow-Origin") != tc.allow || w.Header().Get("Vary") != "Origin" {
			t.Fatalf("%+v: code=%d headers=%v", tc, w.Code, w.Header())
		}
	}
}

func TestSyncConfig(t *testing.T) {
	t.Setenv("CTI_ADMIN_TOKEN", "test-token")
	t.Setenv("CTI_ENABLE_SYNC", "false")
	if syncEnabled() {
		t.Fatal("production imports must be disabled")
	}
	t.Setenv("CTI_ENABLE_SYNC", "true")
	if !syncEnabled() {
		t.Fatal("local imports should be available with a token")
	}
	t.Setenv("CTI_ADMIN_TOKEN", "")
	if syncEnabled() {
		t.Fatal("imports require token")
	}
}
