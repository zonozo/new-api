package vertex

import (
	"net/http/httptest"
	"testing"

	rootcommon "github.com/QuantumNous/new-api/common"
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
	modes, err := rootcommon.Marshal(map[string]string{model: mode})
	require.NoError(t, err)
	require.NoError(t, config.GlobalConfig.LoadFromDB(map[string]string{
		"billing_setting.billing_mode": string(modes),
	}))
}

func TestEstimateBillingSkipsDurationForFixedVideoPrice(t *testing.T) {
	setBillingMode(t, "vertex-fixed-video", billing_setting.BillingModeRatio)
	gin.SetMode(gin.TestMode)
	c, _ := gin.CreateTestContext(httptest.NewRecorder())
	c.Set("task_request", relaycommon.TaskSubmitReq{
		Duration: 15,
		Metadata: map[string]any{
			"resolution": "4k",
		},
	})

	ratios := (&TaskAdaptor{}).EstimateBilling(c, &relaycommon.RelayInfo{
		OriginModelName: "vertex-fixed-video",
		PriceData:       types.PriceData{UsePrice: true},
	})

	require.Nil(t, ratios)
}

func TestEstimateBillingPerSecondVideoPriceUsesOnlyDuration(t *testing.T) {
	setBillingMode(t, "vertex-per-second-video", billing_setting.BillingModePerSecond)
	gin.SetMode(gin.TestMode)
	c, _ := gin.CreateTestContext(httptest.NewRecorder())
	c.Set("task_request", relaycommon.TaskSubmitReq{
		Duration: 15,
		Metadata: map[string]any{"resolution": "4k"},
	})

	ratios := (&TaskAdaptor{}).EstimateBilling(c, &relaycommon.RelayInfo{
		OriginModelName: "vertex-per-second-video",
		PriceData:       types.PriceData{UsePrice: true},
	})

	assert.Equal(t, map[string]float64{"seconds": 15}, ratios)
}
