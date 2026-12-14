package backend.listing.service;

import backend.common.exception.InvalidFieldException;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

@Service
public class PhotoStorage {
    private final Path directory;

    public PhotoStorage(@Value("${app.media.directory}") String path) {
        directory = Path.of(path).toAbsolutePath().normalize();
    }

    public FileSystemResource read(String key) {
        if (!managed(key) || !Files.isRegularFile(directory.resolve(key))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        return new FileSystemResource(directory.resolve(key));
    }

    private boolean managed(String key) {
        return key.matches("[a-f0-9-]{36}[.]jpg");
    }

    public List<String> replace(List<String> previous, List<String> kept, List<MultipartFile> uploads) {
        var created = new ArrayList<String>();
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status == STATUS_ROLLED_BACK) created.forEach(PhotoStorage.this::delete);
                if (status == STATUS_COMMITTED) previous.stream().filter(k -> !kept.contains(k)).forEach(PhotoStorage.this::delete);
            }
        });
        for (var upload : uploads) {
            var photo = decode(upload);
            String key = UUID.randomUUID() + ".jpg";
            created.add(key);
            try {
                Files.createDirectories(directory);
                try (var output = Files.newOutputStream(directory.resolve(key))) {
                    if (!ImageIO.write(photo, "jpg", output)) throw new IOException("JPEG encoder unavailable");
                }
            } catch (IOException e) {
                throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Photo storage unavailable", e);
            }
        }
        var keys = new ArrayList<>(kept);
        keys.addAll(created);
        return keys;
    }

    private BufferedImage decode(MultipartFile upload) {
        try (var input = upload.getInputStream(); var stream = new MemoryCacheImageInputStream(input)) {
            var readers = ImageIO.getImageReaders(stream);
            if (!readers.hasNext()) throw new IOException();
            var reader = readers.next();
            try {
                if (!Set.of("JPEG", "PNG").contains(reader.getFormatName().toUpperCase(Locale.ROOT))) throw new IOException();
                reader.setInput(stream, true, true);
                int width = reader.getWidth(0), height = reader.getHeight(0);
                if ((long) width * height > 25_000_000L || Math.max(width, height) > 10000) throw new IOException();
                int sample = Math.max(1, Math.max(width, height) / 1600);
                var params = reader.getDefaultReadParam();
                params.setSourceSubsampling(sample, sample, 0, 0);
                var decoded = reader.read(0, params);
                var rgb = new BufferedImage(decoded.getWidth(), decoded.getHeight(), BufferedImage.TYPE_INT_RGB);
                var g = rgb.createGraphics();
                try {
                    g.drawImage(decoded, 0, 0, Color.WHITE, null);
                } finally {
                    g.dispose();
                }
                return rgb;
            } finally {
                reader.dispose();
            }
        } catch (IOException | IllegalArgumentException e) {
            throw new InvalidFieldException("photos", "Choose valid JPEG or PNG photos up to 25 megapixels.");
        }
    }

    private void delete(String key) {
        if (!managed(key)) return;
        try {
            Files.deleteIfExists(directory.resolve(key));
        } catch (IOException e) {
            LoggerFactory.getLogger(PhotoStorage.class).warn("Could not remove unused listing photo {}", key, e);
        }
    }
}
