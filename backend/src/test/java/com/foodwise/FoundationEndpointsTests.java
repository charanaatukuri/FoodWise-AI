package com.foodwise;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import javax.imageio.ImageIO;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.ApplicationContext;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@ActiveProfiles("test-no-db")
@AutoConfigureMockMvc
class FoundationEndpointsTests {
    @Autowired MockMvc mvc;
    @MockitoBean FastApiClient client;

    @Test
    void endpointTestsUseOnlyTheDatabaseFreeProfile(@Autowired ApplicationContext context) {
        assertArrayEquals(new String[]{"test-no-db"}, context.getEnvironment().getActiveProfiles());
        assertFalse(context.containsBean("migrateFoodwise"));
        assertTrue(context.getBeansOfType(DataSource.class).isEmpty());
    }

    @Test
    void livenessIsIndependentOfFastApi() throws Exception {
        mvc.perform(get("/api/health/live").header("Accept-Language", "fr, hi-IN;q=0.8"))
            .andExpect(status().isOk())
            .andExpect(header().exists("X-Request-Id"))
            .andExpect(header().string("Content-Language", "hi"))
            .andExpect(jsonPath("$.data.status").value("up"));
        verifyNoInteractions(client);
    }

    @Test
    void readinessReportsUnavailableCapability() throws Exception {
        mvc.perform(get("/api/health/ready"))
            .andExpect(status().isServiceUnavailable())
            .andExpect(jsonPath("$.data.capabilities.ocr").value("unavailable"))
            .andExpect(jsonPath("$.data.capabilities.freshness").doesNotExist())
            .andExpect(jsonPath("$.data.capabilities.weather").doesNotExist());
    }

    @Test
    void returnsRealUploadResult() throws Exception {
        when(client.scan(any(), any(), any())).thenReturn(new ApiContract.ScanResult(
            "review_required", false, "ocr.reviewRequired", List.of(), List.of()));
        mvc.perform(multipart("/api/food/scan").file(validImage()).file(metadata("auto")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.mock").value(false))
            .andExpect(jsonPath("$.warnings").isEmpty());
    }

    @Test
    void rejectsUnsupportedAndOversizedUploadsBeforeForwarding() throws Exception {
        var text = new MockMultipartFile("images", "label.txt", "text/plain", new byte[]{1});
        var large = new MockMultipartFile("images", "label.png", "image/png", new byte[5 * 1024 * 1024 + 1]);
        mvc.perform(multipart("/api/food/scan").file(text).file(metadata("auto")))
            .andExpect(status().isUnsupportedMediaType())
            .andExpect(jsonPath("$.error.code").value("UNSUPPORTED_IMAGE_TYPE"));
        mvc.perform(multipart("/api/food/scan").file(large).file(metadata("auto")))
            .andExpect(status().isPayloadTooLarge())
            .andExpect(jsonPath("$.error.code").value("IMAGE_TOO_LARGE"));
        verifyNoInteractions(client);
    }

    @Test
    void rejectsInvalidLocaleInMetadata() throws Exception {
        mvc.perform(multipart("/api/food/scan").file(validImage()).file(metadata("fr")))
            .andExpect(status().isUnprocessableContent())
            .andExpect(jsonPath("$.error.fieldErrors[0].path").value("/metadata/ocrLanguage"));
        verifyNoInteractions(client);
    }

    @Test
    void decodedPngUsesBoundedRgbRaster() throws Exception {
        var image = LabelImages.validate(List.of(validImage())).get(0);
        var expected = java.nio.ByteBuffer.allocate(27);
        expected.putInt(0x46575231).putInt(0x01030000).putInt(1).putInt(1).putInt(3).putInt(3);
        org.junit.jupiter.api.Assertions.assertArrayEquals(expected.array(), image.bytes());
    }

    private MockMultipartFile validImage() throws Exception {
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(1, 1, BufferedImage.TYPE_INT_RGB), "png", bytes);
        return new MockMultipartFile("images", "label.png", "image/png", bytes.toByteArray());
    }

    private MockMultipartFile metadata(String language) {
        byte[] json = ("{\"ocrLanguage\":\"" + language + "\"}").getBytes(StandardCharsets.UTF_8);
        return new MockMultipartFile("metadata", "metadata.json", "application/json", json);
    }
}
