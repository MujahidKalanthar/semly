package com.semly.app;

import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Pattern;

/**
 * Native Capacitor bridge for SEMLY's custom Android APK update mechanism.
 *
 * Exposes installed app version metadata (authoritative versionCode / versionName),
 * unknown-app installation permission checks, HTTPS APK downloading with streaming
 * SHA-256 integrity verification, and secure FileProvider-backed installation.
 */
@CapacitorPlugin(name = "SemlyAppUpdate")
public class AppUpdatePlugin extends Plugin {
    private static final String UPDATES_DIR_NAME = "updates";
    private static final String DEFAULT_APK_NAME = "semly-update.apk";
    private static final int CONNECT_TIMEOUT_MS = 15_000;
    private static final int READ_TIMEOUT_MS = 30_000;
    private static final int MAX_REDIRECTS = 5;
    private static final long PROGRESS_THROTTLE_MS = 120;
    private static final Pattern SHA256_PATTERN = Pattern.compile("^[a-fA-F0-9]{64}$");

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final AtomicBoolean isDownloading = new AtomicBoolean(false);

    @PluginMethod
    public void getAppInfo(PluginCall call) {
        try {
            Context context = getContext();
            PackageManager pm = context.getPackageManager();
            String packageName = context.getPackageName();
            PackageInfo info;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                info = pm.getPackageInfo(packageName, PackageManager.PackageInfoFlags.of(0));
            } else {
                info = pm.getPackageInfo(packageName, 0);
            }

            long versionCode;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                versionCode = info.getLongVersionCode();
            } else {
                //noinspection deprecation
                versionCode = info.versionCode;
            }

            JSObject result = new JSObject();
            result.put("versionCode", versionCode);
            result.put("versionName", info.versionName != null ? info.versionName : "0.0.0");
            result.put("packageName", packageName);
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Failed to read installed app version info.", "APP_INFO_ERROR", e);
        }
    }

    @PluginMethod
    public void canInstallPackages(PluginCall call) {
        boolean granted = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            granted = getContext().getPackageManager().canRequestPackageInstalls();
        }
        JSObject result = new JSObject();
        result.put("granted", granted);
        call.resolve(result);
    }

    @PluginMethod
    public void openInstallPermissionSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            JSObject result = new JSObject();
            result.put("opened", false);
            call.resolve(result);
            return;
        }

        try {
            String packageName = getContext().getPackageName();
            Intent intent = new Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + packageName)
            );
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            JSObject result = new JSObject();
            result.put("opened", true);
            call.resolve(result);
        } catch (ActivityNotFoundException e) {
            // Fallback to general app details settings on heavily customized ROMs
            try {
                Intent fallback = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                fallback.setData(Uri.parse("package:" + getContext().getPackageName()));
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(fallback);
                JSObject result = new JSObject();
                result.put("opened", true);
                call.resolve(result);
            } catch (Exception inner) {
                call.reject("Unable to open Android installation permission settings.", "SETTINGS_ERROR", inner);
            }
        } catch (Exception e) {
            call.reject("Unable to open Android installation permission settings.", "SETTINGS_ERROR", e);
        }
    }

    @PluginMethod
    public void downloadAndVerifyApk(PluginCall call) {
        String downloadUrl = call.getString("url", "").trim();
        String expectedSha256 = call.getString("expectedSha256", "").trim().toLowerCase(Locale.US);
        String requestedFileName = call.getString("fileName", DEFAULT_APK_NAME);

        if (!downloadUrl.startsWith("https://")) {
            call.reject("APK download URL must use HTTPS.", "INVALID_URL");
            return;
        }
        if (!SHA256_PATTERN.matcher(expectedSha256).matches()) {
            call.reject("A valid 64-character SHA-256 checksum is required.", "INVALID_CHECKSUM");
            return;
        }
        if (!isDownloading.compareAndSet(false, true)) {
            call.reject("An update download is already in progress.", "DOWNLOAD_IN_PROGRESS");
            return;
        }

        final String safeFileName = sanitizeFileName(requestedFileName);

        executor.execute(() -> {
            HttpURLConnection connection = null;
            File updatesDir = new File(getContext().getCacheDir(), UPDATES_DIR_NAME);
            File targetFile = new File(updatesDir, safeFileName);
            File tempFile = new File(updatesDir, safeFileName + ".part");

            try {
                if (!updatesDir.exists() && !updatesDir.mkdirs()) {
                    throw new IllegalStateException("Failed to create cache directory for updates.");
                }
                cleanupOldFiles(updatesDir);

                connection = openHttpsConnectionWithRedirects(downloadUrl, MAX_REDIRECTS);
                int status = connection.getResponseCode();
                if (status < 200 || status >= 300) {
                    call.reject(
                        "Update server returned HTTP " + status + ".",
                        "HTTP_ERROR"
                    );
                    return;
                }

                long totalBytes = connection.getContentLengthLong();
                MessageDigest digest = MessageDigest.getInstance("SHA-256");

                long receivedBytes = 0;
                long lastProgressSent = 0;
                byte[] buffer = new byte[16 * 1024];

                try (
                    InputStream in = new BufferedInputStream(connection.getInputStream());
                    FileOutputStream out = new FileOutputStream(tempFile, false)
                ) {
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        out.write(buffer, 0, read);
                        digest.update(buffer, 0, read);
                        receivedBytes += read;

                        long now = System.currentTimeMillis();
                        if (now - lastProgressSent >= PROGRESS_THROTTLE_MS) {
                            lastProgressSent = now;
                            emitProgress(receivedBytes, totalBytes);
                        }
                    }
                    out.flush();
                }

                // Final 100% progress event before verification
                emitProgress(receivedBytes, totalBytes > 0 ? totalBytes : receivedBytes);

                if (receivedBytes == 0 || !isValidZipMagic(tempFile)) {
                    safeDelete(tempFile);
                    call.reject(
                        "Downloaded file is not a valid Android APK package.",
                        "INVALID_APK"
                    );
                    return;
                }

                String actualSha256 = bytesToHex(digest.digest());
                if (!actualSha256.equalsIgnoreCase(expectedSha256)) {
                    safeDelete(tempFile);
                    call.reject(
                        "APK integrity check failed (SHA-256 mismatch). Installation blocked.",
                        "CHECKSUM_MISMATCH"
                    );
                    return;
                }

                if (targetFile.exists()) {
                    safeDelete(targetFile);
                }
                if (!tempFile.renameTo(targetFile)) {
                    throw new IllegalStateException("Failed to finalize downloaded APK file.");
                }

                JSObject result = new JSObject();
                result.put("fileName", safeFileName);
                result.put("sha256", actualSha256);
                result.put("sizeBytes", receivedBytes);
                call.resolve(result);
            } catch (Exception e) {
                safeDelete(tempFile);
                call.reject(
                    e.getMessage() != null ? e.getMessage() : "Failed to download APK update.",
                    "DOWNLOAD_FAILED",
                    e
                );
            } finally {
                if (connection != null) {
                    connection.disconnect();
                }
                isDownloading.set(false);
            }
        });
    }

    @PluginMethod
    public void installApk(PluginCall call) {
        String requestedFileName = call.getString("fileName", DEFAULT_APK_NAME);
        String safeFileName = sanitizeFileName(requestedFileName);

        File updatesDir = new File(getContext().getCacheDir(), UPDATES_DIR_NAME);
        File apkFile = new File(updatesDir, safeFileName);

        if (!apkFile.exists() || !apkFile.isFile()) {
            call.reject("Downloaded APK file was not found. Please download again.", "FILE_NOT_FOUND");
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
            !getContext().getPackageManager().canRequestPackageInstalls()) {
            call.reject(
                "Allow SEMLY to install unknown apps to complete this update.",
                "PERMISSION_REQUIRED"
            );
            return;
        }

        try {
            String authority = getContext().getPackageName() + ".fileprovider";
            Uri contentUri = FileProvider.getUriForFile(getContext(), authority, apkFile);

            Intent installIntent = new Intent(Intent.ACTION_VIEW);
            installIntent.setDataAndType(contentUri, "application/vnd.android.package-archive");
            installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            installIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);

            getContext().startActivity(installIntent);

            JSObject result = new JSObject();
            result.put("launched", true);
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Failed to launch Android package installer.", "INSTALL_FAILED", e);
        }
    }

    @Override
    protected void handleOnDestroy() {
        executor.shutdownNow();
        super.handleOnDestroy();
    }

    private void emitProgress(long receivedBytes, long totalBytes) {
        JSObject payload = new JSObject();
        payload.put("receivedBytes", receivedBytes);
        payload.put("totalBytes", totalBytes > 0 ? totalBytes : 0);
        int percent = totalBytes > 0 ? (int) Math.min(100, Math.round((receivedBytes * 100.0) / totalBytes)) : -1;
        payload.put("percent", percent);
        notifyListeners("downloadProgress", payload);
    }

    private HttpURLConnection openHttpsConnectionWithRedirects(String initialUrl, int remainingRedirects)
        throws Exception {
        String currentUrl = initialUrl;
        for (int i = 0; i <= remainingRedirects; i++) {
            URL url = new URL(currentUrl);
            if (!"https".equalsIgnoreCase(url.getProtocol())) {
                throw new SecurityException("Refusing non-HTTPS redirect during APK download.");
            }
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(CONNECT_TIMEOUT_MS);
            conn.setReadTimeout(READ_TIMEOUT_MS);
            conn.setRequestMethod("GET");
            conn.setRequestProperty("Accept", "application/vnd.android.package-archive, application/octet-stream, */*");

            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_PERM ||
                code == HttpURLConnection.HTTP_MOVED_TEMP ||
                code == HttpURLConnection.HTTP_SEE_OTHER ||
                code == 307 || code == 308) {
                String location = conn.getHeaderField("Location");
                conn.disconnect();
                if (location == null || location.trim().isEmpty()) {
                    throw new IllegalStateException("Redirect missing Location header.");
                }
                URL next = new URL(url, location);
                currentUrl = next.toString();
                continue;
            }
            return conn;
        }
        throw new IllegalStateException("Too many redirects while downloading APK.");
    }

    private static String sanitizeFileName(String raw) {
        if (raw == null || raw.trim().isEmpty()) {
            return DEFAULT_APK_NAME;
        }
        String base = new File(raw).getName().replaceAll("[^a-zA-Z0-9._-]", "_");
        if (!base.toLowerCase(Locale.US).endsWith(".apk")) {
            base = base + ".apk";
        }
        return base.isEmpty() ? DEFAULT_APK_NAME : base;
    }

    private static void cleanupOldFiles(File dir) {
        File[] files = dir.listFiles();
        if (files == null) return;
        for (File f : files) {
            safeDelete(f);
        }
    }

    private static void safeDelete(File file) {
        if (file != null && file.exists()) {
            //noinspection ResultOfMethodCallIgnored
            file.delete();
        }
    }

    private static boolean isValidZipMagic(File file) {
        try (FileInputStream fis = new FileInputStream(file)) {
            byte[] header = new byte[4];
            if (fis.read(header) < 4) return false;
            return header[0] == 0x50 && header[1] == 0x4B && header[2] == 0x03 && header[3] == 0x04;
        } catch (Exception e) {
            return false;
        }
    }

    private static String bytesToHex(byte[] bytes) {
        StringBuilder sb = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) {
            sb.append(String.format(Locale.US, "%02x", b));
        }
        return sb.toString();
    }
}
