package com.foodwise;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.Semaphore;
import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import org.springframework.http.MediaType;
import org.springframework.web.multipart.MultipartFile;

final class LabelImages {
    private static final int MAX_BYTES = 5 * 1024 * 1024;
    private static final long MAX_PIXELS = 20_000_000L;
    // Cap work at the gateway before decoding or sending image bytes upstream.
    static final Semaphore SLOTS = new Semaphore(2);

    record Image(byte[] bytes, MediaType contentType, String filename) {}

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
                    var image = reader.read(0);
                    if (image == null) throw ApiFailure.invalidImage();
                    image.flush();
                    return new Image(bytes, MediaType.parseMediaType(declared), "label." + format);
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
