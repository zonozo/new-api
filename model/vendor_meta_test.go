package model

import (
	"testing"

	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

func TestEnsureBuiltinVendorsIsIdempotent(t *testing.T) {
	previousDB := DB
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	require.NoError(t, err)
	DB = db
	t.Cleanup(func() { DB = previousDB })

	require.NoError(t, DB.AutoMigrate(&Vendor{}))
	require.NoError(t, DB.Create(&Vendor{
		Name:   "Jimeng",
		Icon:   "custom-icon",
		Status: 2,
	}).Error)

	require.NoError(t, ensureBuiltinVendors())
	require.NoError(t, ensureBuiltinVendors())

	var vendors []Vendor
	require.NoError(t, DB.Order("name ASC").Find(&vendors).Error)
	require.Len(t, vendors, 2)

	byName := make(map[string]Vendor, len(vendors))
	for _, vendor := range vendors {
		byName[vendor.Name] = vendor
	}
	assert.Equal(t, "custom-icon", byName["Jimeng"].Icon)
	assert.Equal(t, 2, byName["Jimeng"].Status)
	assert.Equal(t, "Doubao.Color", byName["DoubaoVideo"].Icon)
	assert.Equal(t, 1, byName["DoubaoVideo"].Status)
}
