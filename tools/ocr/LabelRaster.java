import java.io.BufferedOutputStream;
import java.io.ByteArrayInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.MemoryCacheImageInputStream;

/** Standalone, offline PNG/JPEG to packed FWR1 adapter. Input must already be upright. */
public class LabelRaster {
    private static final int MAX_INPUT = 5 * 1024 * 1024;

    public static void main(String[] args) {
        try {
            if (args.length != 1) throw new IOException();
            Path file = Path.of(args[0]);
            if (!Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS)) throw new IOException();
            byte[] encoded;
            try (var input = Files.newInputStream(file, LinkOption.NOFOLLOW_LINKS)) {
                encoded = input.readNBytes(MAX_INPUT + 1);
            }
            if (encoded.length > MAX_INPUT) throw new IOException();
            try (var stream = new MemoryCacheImageInputStream(new ByteArrayInputStream(encoded))) {
                var readers = ImageIO.getImageReaders(stream);
                while (readers.hasNext()) {
                    ImageReader reader = readers.next();
                    try {
                        if (reader.getClass().getModule() != ImageIO.class.getModule()) continue;
                        String format = reader.getFormatName();
                        if (!format.equalsIgnoreCase("jpeg") && !format.equalsIgnoreCase("png")) continue;
                        reader.setInput(stream, true, true);
                        writeRaster(reader);
                        return;
                    } finally {
                        reader.dispose();
                    }
                }
                throw new IOException();
            }
        } catch (IOException | RuntimeException failure) {
            System.err.println("Image rejected or raster conversion failed.");
            System.exit(1);
        }
    }

    private static int scaled(int n, int step) {
        return (n + step - 1) / step;
    }

    private static void writeRaster(ImageReader reader) throws IOException {
        int w = reader.getWidth(0), h = reader.getHeight(0);
        if (w < 1 || h < 1 || (long) w * h > 20_000_000) throw new IOException();
        int step = Math.max(1, scaled(Math.max(w, h), 2048));
        while ((long) scaled(w, step) * scaled(h, step) > 1_048_576) step++;
        var params = reader.getDefaultReadParam();
        params.setSourceSubsampling(step, step, 0, 0);
        var image = reader.read(0, params);
        try {
            int width = scaled(w, step), height = scaled(h, step);
            if (image.getWidth() != width || image.getHeight() != height) throw new IOException();
            var out = new DataOutputStream(new BufferedOutputStream(System.out));
            out.writeBytes("FWR1");
            out.writeByte(1);
            out.writeByte(3);
            out.writeShort(0);
            out.writeInt(width);
            out.writeInt(height);
            out.writeInt(width * 3);
            out.writeInt(width * height * 3);
            for (int y = 0; y < height; y++) {
                for (int x = 0; x < width; x++) {
                    int argb = image.getRGB(x, y);
                    int alpha = argb >>> 24;
                    for (int shift = 16; shift >= 0; shift -= 8) {
                        int channel = (argb >>> shift) & 255;
                        out.writeByte((channel * alpha + 255 * (255 - alpha) + 127) / 255);
                    }
                }
            }
            out.flush();
            if (System.out.checkError()) throw new IOException();
        } finally {
            image.flush();
        }
    }
}
