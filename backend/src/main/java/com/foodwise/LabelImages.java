package com.foodwise;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.List;
import java.util.Locale;
import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import java.nio.ByteBuffer;
import org.springframework.web.multipart.MultipartFile;

final class LabelImages {
    private static final int MAX_BYTES = 5 * 1024 * 1024;
    private static final long MAX_PIXELS = 20_000_000L;

    record Image(byte[] bytes) {}

    private LabelImages() {}

    static List<Image> validate(List<MultipartFile> files) {
        if (files.isEmpty() || files.size() > 3) {
            throw new ApiFailure(422, "INVALID_IMAGE_COUNT", "ocr.invalidImageCount", false);
        }
        return files.stream().map(LabelImages::read).toList();
    }

    private static Image read(MultipartFile file) {
        if (file.isEmpty()) throw ApiFailure.invalidImage();
        if (file.getSize() > MAX_BYTES) {
            throw new ApiFailure(413, "IMAGE_TOO_LARGE", "ocr.imageTooLarge", false);
        }
        String declared = file.getContentType();
        if (!"image/jpeg".equals(declared) && !"image/png".equals(declared) && !"image/webp".equals(declared)) throw unsupported();

        try {
            byte[] bytes = file.getBytes();
            try (var input = new MemoryCacheImageInputStream(new ByteArrayInputStream(bytes))) {
                var readers = ImageIO.getImageReaders(input);
                if (!readers.hasNext()) throw unsupported();
                var reader = readers.next();
                try {
                    String format = reader.getFormatName().toLowerCase(Locale.ROOT);
                    if (!declared.equals("image/" + format)) throw unsupported();
                    reader.setInput(input, true, true);
                    if ((long) reader.getWidth(0) * reader.getHeight(0) > MAX_PIXELS) {
                        throw new ApiFailure(413, "IMAGE_TOO_LARGE", "ocr.imageTooLarge", false);
                    }
                    int w = reader.getWidth(0), h = reader.getHeight(0);
                    int step = Math.max(1, (Math.max(w, h) + 2047) / 2048);
                    while ((long) ((w + step - 1) / step) * ((h + step - 1) / step) > 1_048_576) step++;
                    var params = reader.getDefaultReadParam();
                    params.setSourceSubsampling(step, step, 0, 0);
                    var image = reader.read(0, params);
                    try {
                        int width = image.getWidth(), height = image.getHeight();
                        if (width != (w + step - 1) / step || height != (h + step - 1) / step)
                            throw ApiFailure.invalidImage();
                        int size = width * height * 3;
                        var raster = ByteBuffer.allocate(24 + size);
                        raster.putInt(0x46575231).putInt(0x01030000).putInt(width).putInt(height)
                            .putInt(width * 3).putInt(size);
                        for (int y = 0; y < height; y++) {
                            for (int x = 0; x < width; x++) {
                                int argb = image.getRGB(x, y), alpha = argb >>> 24;
                                for (int shift = 16; shift >= 0; shift -= 8) {
                                    int channel = (argb >>> shift) & 255;
                                    raster.put((byte) ((channel * alpha + 255 * (255 - alpha) + 127) / 255));
                                }
                            }
                        }
                        return new Image(raster.array());
                    } finally {
                        image.flush();
                    }
                } finally {
                    reader.dispose();
                }
            }
        } catch (IOException | IllegalArgumentException exception) {
            throw ApiFailure.invalidImage();
        }
    }

    private static ApiFailure unsupported() {
        return new ApiFailure(415, "UNSUPPORTED_IMAGE_TYPE", "ocr.unsupportedImage", false);
    }
}
