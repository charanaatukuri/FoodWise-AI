package com.foodwise;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class FoundationEndpointsTests {
    @Autowired MockMvc mvc;
    @MockitoBean FastApiClient client;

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
            .andExpect(jsonPath("$.data.capabilities.ocr").value("unavailable"));
    }

    @Test
    void marksValidUploadAsMock() throws Exception {
        when(client.scan(any(), any(), any())).thenReturn(new ApiContract.ScanResult(
            "review_required", true, "ocr.mockResult", List.of(), List.of()));
        mvc.perform(multipart("/api/food/scan").file(validImage()).file(metadata("auto")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.mock").value(true))
            .andExpect(jsonPath("$.warnings[0].code").value("MOCK_OCR"));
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
