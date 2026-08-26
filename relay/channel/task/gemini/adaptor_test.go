package gemini

import (
	"io"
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

func TestBuildRequestBodyIncludesVideoReference(t *testing.T) {
	gin.SetMode(gin.TestMode)
	c, _ := gin.CreateTestContext(httptest.NewRecorder())
	c.Request = httptest.NewRequest("POST", "/v1/videos", nil)
	c.Set("task_request", relaycommon.TaskSubmitReq{
		Prompt: "continue the movement",
		Metadata: map[string]interface{}{
			"input_video": "data:video/mp4;base64,AAAA",
		},
	})

	body, err := (&TaskAdaptor{}).BuildRequestBody(c, &relaycommon.RelayInfo{})
	require.NoError(t, err)
	data, err := io.ReadAll(body)
	require.NoError(t, err)

	var payload VeoRequestPayload
	require.NoError(t, rootcommon.Unmarshal(data, &payload))
	require.Len(t, payload.Instances, 1)
	require.NotNil(t, payload.Instances[0].Video)
	assert.Equal(t, "video/mp4", payload.Instances[0].Video.MimeType)
	assert.Equal(t, "AAAA", payload.Instances[0].Video.BytesBase64Encoded)
}

func TestEstimateBillingSkipsDurationForFixedVideoPrice(t *testing.T) {
	setBillingMode(t, "gemini-fixed-video", billing_setting.BillingModeRatio)
	gin.SetMode(gin.TestMode)
	c, _ := gin.CreateTestContext(httptest.NewRecorder())
	c.Set("task_request", relaycommon.TaskSubmitReq{
		Duration: 15,
		Metadata: map[string]any{
			"resolution": "4k",
		},
	})

	ratios := (&TaskAdaptor{}).EstimateBilling(c, &relaycommon.RelayInfo{
		OriginModelName: "gemini-fixed-video",
		PriceData:       types.PriceData{UsePrice: true},
	})

	require.Nil(t, ratios)
}

func TestEstimateBillingAppliesDurationForUsageBasedVideoPrice(t *testing.T) {
	gin.SetMode(gin.TestMode)
	c, _ := gin.CreateTestContext(httptest.NewRecorder())
	c.Set("task_request", relaycommon.TaskSubmitReq{
		Duration: 15,
		Metadata: map[string]any{
			"resolution": "4k",
		},
	})

	ratios := (&TaskAdaptor{}).EstimateBilling(c, &relaycommon.RelayInfo{
		ChannelMeta: &relaycommon.ChannelMeta{UpstreamModelName: "veo-3.1-fast-generate-preview"},
	})

	require.Equal(t, map[string]float64{
		"seconds":    15,
		"resolution": 2.333333,
	}, ratios)
}

func TestEstimateBillingPerSecondVideoPriceUsesOnlyDuration(t *testing.T) {
	setBillingMode(t, "gemini-per-second-video", billing_setting.BillingModePerSecond)
	gin.SetMode(gin.TestMode)
	c, _ := gin.CreateTestContext(httptest.NewRecorder())
	c.Set("task_request", relaycommon.TaskSubmitReq{
		Duration: 15,
		Metadata: map[string]any{"resolution": "4k"},
	})

	ratios := (&TaskAdaptor{}).EstimateBilling(c, &relaycommon.RelayInfo{
		OriginModelName: "gemini-per-second-video",
		PriceData:       types.PriceData{UsePrice: true},
	})

	assert.Equal(t, map[string]float64{"seconds": 15}, ratios)
}
