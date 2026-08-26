package sora

import (
	"net/http/httptest"
	"testing"

	"github.com/QuantumNous/new-api/common"
	relaycommon "github.com/QuantumNous/new-api/relay/common"
	"github.com/QuantumNous/new-api/setting/billing_setting"
	"github.com/QuantumNous/new-api/setting/config"
	"github.com/QuantumNous/new-api/types"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func setBillingMode(t *testing.T, model, mode string) {
	t.Helper()
	saved := map[string]string{}
	require.NoError(t, config.GlobalConfig.SaveToDB(func(key, value string) error {
		saved[key] = value
		return nil
	}))
	t.Cleanup(func() {
		require.NoError(t, config.GlobalConfig.LoadFromDB(saved))
	})
	modes, err := common.Marshal(map[string]string{model: mode})
	require.NoError(t, err)
	require.NoError(t, config.GlobalConfig.LoadFromDB(map[string]string{
		"billing_setting.billing_mode": string(modes),
	}))
}

func soraBillingContext() *gin.Context {
	gin.SetMode(gin.TestMode)
	c, _ := gin.CreateTestContext(httptest.NewRecorder())
	c.Set("task_request", relaycommon.TaskSubmitReq{
		Duration: 15,
		Seconds:  "15",
		Size:     "1792x1024",
	})
	return c
}

func TestEstimateBillingFixedVideoPriceDoesNotUseDuration(t *testing.T) {
	setBillingMode(t, "sora-fixed-video", billing_setting.BillingModeRatio)
	ratios := (&TaskAdaptor{}).EstimateBilling(soraBillingContext(), &relaycommon.RelayInfo{
		OriginModelName: "sora-fixed-video",
		TaskRelayInfo:   &relaycommon.TaskRelayInfo{},
		PriceData:       types.PriceData{UsePrice: true},
	})

	assert.Nil(t, ratios)
}

func TestEstimateBillingPerSecondVideoPriceUsesOnlyDuration(t *testing.T) {
	setBillingMode(t, "sora-per-second-video", billing_setting.BillingModePerSecond)
	ratios := (&TaskAdaptor{}).EstimateBilling(soraBillingContext(), &relaycommon.RelayInfo{
		OriginModelName: "sora-per-second-video",
		TaskRelayInfo:   &relaycommon.TaskRelayInfo{},
		PriceData:       types.PriceData{UsePrice: true},
	})

	assert.Equal(t, map[string]float64{"seconds": 15}, ratios)
}

func TestEstimateBillingUsageBasedVideoPriceKeepsDurationAndSize(t *testing.T) {
	ratios := (&TaskAdaptor{}).EstimateBilling(soraBillingContext(), &relaycommon.RelayInfo{TaskRelayInfo: &relaycommon.TaskRelayInfo{}})

	assert.Equal(t, map[string]float64{
		"seconds": 15,
		"size":    1.666667,
	}, ratios)
}
