package ali

import (
	"net/http/httptest"
	"strings"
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

func testRelayInfo() *relaycommon.RelayInfo {
	return &relaycommon.RelayInfo{ChannelMeta: &relaycommon.ChannelMeta{}}
}

func TestConvertToAliRequestWan27I2VBuildsMediaFromImage(t *testing.T) {
	aliReq, err := (&TaskAdaptor{}).convertToAliRequest(testRelayInfo(), relaycommon.TaskSubmitReq{Model: "wan2.7-i2v", Prompt: "animate the first frame", Image: "https://example.com/first.png", Size: "720p", Duration: 10})
	require.NoError(t, err)
	require.Equal(t, "wan2.7-i2v", aliReq.Model)
	require.Equal(t, "720P", aliReq.Parameters.Resolution)
	require.Equal(t, 10, aliReq.Parameters.Duration)
	require.Equal(t, []AliVideoMedia{{Type: "first_frame", URL: "https://example.com/first.png"}}, aliReq.Input.Media)
	require.Empty(t, aliReq.Input.ImgURL)
	body, err := common.Marshal(aliReq)
	require.NoError(t, err)
	require.Contains(t, string(body), `"media"`)
	require.NotContains(t, string(body), `"img_url"`)
}

func TestConvertToAliRequestWan27I2VBuildsFirstAndLastFrameFromImages(t *testing.T) {
	aliReq, err := (&TaskAdaptor{}).convertToAliRequest(testRelayInfo(), relaycommon.TaskSubmitReq{Model: "wan2.7-i2v", Prompt: "interpolate between frames", Images: []string{"https://example.com/first.png", "https://example.com/last.png"}})
	require.NoError(t, err)
	require.Equal(t, []AliVideoMedia{{Type: "first_frame", URL: "https://example.com/first.png"}, {Type: "last_frame", URL: "https://example.com/last.png"}}, aliReq.Input.Media)
}

func TestConvertToAliRequestWan27I2VPrefersImageBeforeImagesAndInputReference(t *testing.T) {
	aliReq, err := (&TaskAdaptor{}).convertToAliRequest(testRelayInfo(), relaycommon.TaskSubmitReq{Model: "wan2.7-i2v", Prompt: "use the direct image", Image: " https://example.com/direct.png ", Images: []string{"https://example.com/images-first.png", " https://example.com/images-last.png "}, InputReference: "https://example.com/input-reference.png"})
	require.NoError(t, err)
	require.Equal(t, []AliVideoMedia{{Type: "first_frame", URL: "https://example.com/direct.png"}, {Type: "last_frame", URL: "https://example.com/images-last.png"}}, aliReq.Input.Media)
}

func TestConvertToAliRequestWan27I2VFallsBackToFirstNonEmptyImage(t *testing.T) {
	aliReq, err := (&TaskAdaptor{}).convertToAliRequest(testRelayInfo(), relaycommon.TaskSubmitReq{Model: "wan2.7-i2v", Prompt: "skip blank images", Image: " ", Images: []string{" ", " https://example.com/first.png ", " https://example.com/last.png "}, InputReference: "https://example.com/input-reference.png"})
	require.NoError(t, err)
	require.Equal(t, []AliVideoMedia{{Type: "first_frame", URL: "https://example.com/first.png"}, {Type: "last_frame", URL: "https://example.com/last.png"}}, aliReq.Input.Media)
}

func TestConvertToAliRequestWan27I2VKeepsExplicitMetadataMedia(t *testing.T) {
	req := relaycommon.TaskSubmitReq{Model: "wan2.7-i2v", Prompt: "continue the clip", Image: "https://example.com/direct.png", Images: []string{"https://example.com/images-first.png", "https://example.com/images-last.png"}, InputReference: "https://example.com/input-reference.png", Metadata: map[string]interface{}{"input": map[string]interface{}{"media": []interface{}{map[string]interface{}{"type": "first_clip", "url": "https://example.com/input.mp4"}}}}}
	aliReq, err := (&TaskAdaptor{}).convertToAliRequest(testRelayInfo(), req)
	require.NoError(t, err)
	require.Equal(t, []AliVideoMedia{{Type: "first_clip", URL: "https://example.com/input.mp4"}}, aliReq.Input.Media)
	require.Empty(t, aliReq.Input.ImgURL)
	body, err := common.Marshal(aliReq)
	require.NoError(t, err)
	require.Contains(t, string(body), `"media"`)
	require.NotContains(t, string(body), `"img_url"`)
}

func TestConvertToAliRequestWan27I2VRequiresMedia(t *testing.T) {
	_, err := (&TaskAdaptor{}).convertToAliRequest(testRelayInfo(), relaycommon.TaskSubmitReq{Model: "wan2.7-i2v", Prompt: "animate without a frame"})
	require.Error(t, err)
	require.True(t, strings.Contains(err.Error(), "requires image"))
}

func TestConvertToAliRequestWan25I2VKeepsLegacyImgURL(t *testing.T) {
	aliReq, err := (&TaskAdaptor{}).convertToAliRequest(testRelayInfo(), relaycommon.TaskSubmitReq{Model: "wan2.5-i2v-preview", Prompt: "animate the first frame", Image: "https://example.com/first.png"})
	require.NoError(t, err)
	require.Equal(t, "https://example.com/first.png", aliReq.Input.ImgURL)
	require.Empty(t, aliReq.Input.Media)
	body, err := common.Marshal(aliReq)
	require.NoError(t, err)
	require.Contains(t, string(body), `"img_url"`)
	require.NotContains(t, string(body), `"media"`)
}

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

func aliBillingContext() *gin.Context {
	gin.SetMode(gin.TestMode)
	c, _ := gin.CreateTestContext(httptest.NewRecorder())
	c.Set("task_request", relaycommon.TaskSubmitReq{
		Model:    "wan2.5-i2v-preview",
		Duration: 8,
		Size:     "1920*1080",
	})
	return c
}

func aliBillingInfo(model string, usePrice bool) *relaycommon.RelayInfo {
	return &relaycommon.RelayInfo{
		OriginModelName: model,
		ChannelMeta:     &relaycommon.ChannelMeta{UpstreamModelName: "wan2.5-i2v-preview", IsModelMapped: true},
		PriceData:       types.PriceData{UsePrice: usePrice},
	}
}

func TestEstimateBillingFixedVideoPriceDoesNotUseDuration(t *testing.T) {
	setBillingMode(t, "ali-fixed-video", billing_setting.BillingModeRatio)
	ratios := (&TaskAdaptor{}).EstimateBilling(aliBillingContext(), aliBillingInfo("ali-fixed-video", true))

	assert.Nil(t, ratios)
}

func TestEstimateBillingPerSecondVideoPriceUsesOnlyDuration(t *testing.T) {
	setBillingMode(t, "ali-per-second-video", billing_setting.BillingModePerSecond)
	ratios := (&TaskAdaptor{}).EstimateBilling(aliBillingContext(), aliBillingInfo("ali-per-second-video", true))

	assert.Equal(t, map[string]float64{"seconds": 8}, ratios)
}

func TestEstimateBillingUsageBasedVideoPriceKeepsResolution(t *testing.T) {
	ratios := (&TaskAdaptor{}).EstimateBilling(aliBillingContext(), aliBillingInfo("ali-usage-video", false))

	assert.Equal(t, map[string]float64{
		"seconds":          8,
		"resolution-1080P": 1 / 0.3,
	}, ratios)
}
