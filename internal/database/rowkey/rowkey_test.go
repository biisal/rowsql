package rowkey

import (
	"encoding/json"
	"reflect"
	"testing"
	"time"
)

func TestEncodeDecodeRoundTrip(t *testing.T) {
	t.Parallel()
	original := Key{
		Kind:    KindPrimary,
		Columns: []string{"user_id", "note"},
		Values:  []any{int64(9007199254740993), nil},
	}

	encoded, err := original.Encode()
	if err != nil {
		t.Fatal(err)
	}
	decoded, err := Decode(encoded)
	if err != nil {
		t.Fatal(err)
	}

	want := Key{
		Kind:    KindPrimary,
		Columns: []string{"user_id", "note"},
		Values:  []any{json.Number("9007199254740993"), nil},
	}
	if !reflect.DeepEqual(decoded, want) {
		t.Fatalf("decoded = %#v, want %#v", decoded, want)
	}
}

func TestEncodeDecodeUniqueRoundTrip(t *testing.T) {
	t.Parallel()
	original := Key{
		Kind:    KindUnique,
		Columns: []string{"email"},
		Values:  []any{"a@example.com"},
	}

	encoded, err := original.Encode()
	if err != nil {
		t.Fatal(err)
	}
	decoded, err := Decode(encoded)
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(decoded, original) {
		t.Fatalf("decoded = %#v, want %#v", decoded, original)
	}
}

func TestDecodeRejectsInvalidKeys(t *testing.T) {
	t.Parallel()
	validJSON := func(key Key) string {
		encoded, _ := key.Encode()
		return encoded
	}
	tests := map[string]string{
		"not base64":          "!!!",
		"not json":            "bm90LWpzb24",
		"unknown kind":        validJSON(Key{Kind: "other", Columns: []string{"id"}, Values: []any{1}}),
		"removed physical":    validJSON(Key{Kind: "physical", Columns: []string{"rowid"}, Values: []any{1}}),
		"removed all columns": validJSON(Key{Kind: "all", Columns: []string{"a"}, Values: []any{1}}),
		"no columns":          validJSON(Key{Kind: KindPrimary}),
		"length mismatched":   validJSON(Key{Kind: KindPrimary, Columns: []string{"id"}, Values: []any{1, 2}}),
	}
	for name, encoded := range tests {
		if _, err := Decode(encoded); err == nil {
			t.Errorf("%s: expected error", name)
		}
	}
}

func TestNormalizeValue(t *testing.T) {
	t.Parallel()
	moment := time.Date(2024, 1, 2, 3, 4, 5, 0, time.UTC)
	if got := NormalizeValue([]byte("abc")); got != "abc" {
		t.Errorf("bytes: %v", got)
	}
	if got := NormalizeValue(moment); got != "2024-01-02T03:04:05Z" {
		t.Errorf("time: %v", got)
	}
	if got := NormalizeValue(int64(5)); got != int64(5) {
		t.Errorf("int: %v", got)
	}
}
