package com.example.semly.services.storage

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.provider.OpenableColumns
import com.example.semly.domain.model.DocumentModule
import com.example.semly.domain.model.DocumentReference
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.util.UUID

interface DocumentStorageService {
    suspend fun saveDocumentLocally(uri: Uri, module: DocumentModule): DocumentReference
    suspend fun renderDocumentForAi(document: DocumentReference, maxPages: Int = 2): List<Bitmap>
    suspend fun deleteLocalFile(document: DocumentReference)
}

class LocalDocumentStorage(private val context: Context) : DocumentStorageService {

    private val docsDir: File
        get() = File(context.filesDir, "semly_documents").apply {
            if (!exists()) mkdirs()
        }

    override suspend fun saveDocumentLocally(
        uri: Uri,
        module: DocumentModule
    ): DocumentReference = withContext(Dispatchers.IO) {
        val resolver = context.contentResolver
        val mimeType = resolver.getType(uri) ?: "application/octet-stream"
        val displayName = queryDisplayName(uri) ?: "document_${System.currentTimeMillis()}"
        val extension = when {
            mimeType.contains("pdf") -> "pdf"
            mimeType.contains("png") -> "png"
            mimeType.contains("webp") -> "webp"
            else -> "jpg"
        }

        val id = "doc_${UUID.randomUUID().toString().take(8)}"
        val destFile = File(docsDir, "${id}.$extension")

        resolver.openInputStream(uri)?.use { input ->
            FileOutputStream(destFile).use { output ->
                input.copyTo(output)
            }
        } ?: error("Unable to open selected document stream.")

        DocumentReference(
            id = id,
            module = module,
            displayName = displayName,
            mimeType = mimeType,
            localFilePath = destFile.absolutePath,
            sizeBytes = destFile.length(),
            createdAtMillis = System.currentTimeMillis(),
            aiProcessed = false
        )
    }

    override suspend fun renderDocumentForAi(
        document: DocumentReference,
        maxPages: Int
    ): List<Bitmap> = withContext(Dispatchers.IO) {
        val file = File(document.localFilePath)
        if (!file.exists()) {
            error("Local document no longer exists on device.")
        }

        if (document.mimeType.contains("pdf", ignoreCase = true) ||
            file.extension.equals("pdf", ignoreCase = true)
        ) {
            renderPdfPages(file, maxPages)
        } else {
            listOfNotNull(decodeSampledBitmap(file, maxDim = 1600))
        }
    }

    override suspend fun deleteLocalFile(document: DocumentReference) = withContext(Dispatchers.IO) {
        val file = File(document.localFilePath)
        if (file.exists()) {
            file.delete()
        }
        Unit
    }

    private fun renderPdfPages(file: File, maxPages: Int): List<Bitmap> {
        val pfd = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
        return pfd.use { descriptor ->
            PdfRenderer(descriptor).use { renderer ->
                val count = renderer.pageCount.coerceAtMost(maxPages)
                (0 until count).map { pageIndex ->
                    renderer.openPage(pageIndex).use { page ->
                        val scale = 2.0f
                        val width = (page.width * scale).toInt().coerceIn(800, 1800)
                        val height = (page.height * scale).toInt().coerceIn(800, 2200)
                        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
                        Canvas(bitmap).drawColor(Color.WHITE)
                        page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                        bitmap
                    }
                }
            }
        }
    }

    private fun decodeSampledBitmap(file: File, maxDim: Int): Bitmap? {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(file.absolutePath, bounds)
        var inSampleSize = 1
        while (bounds.outWidth / inSampleSize > maxDim || bounds.outHeight / inSampleSize > maxDim) {
            inSampleSize *= 2
        }
        val opts = BitmapFactory.Options().apply { this.inSampleSize = inSampleSize }
        return BitmapFactory.decodeFile(file.absolutePath, opts)
    }

    private fun queryDisplayName(uri: Uri): String? {
        return runCatching {
            context.contentResolver.query(uri, null, null, null, null)?.use { cursor ->
                val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                if (idx >= 0 && cursor.moveToFirst()) cursor.getString(idx) else null
            }
        }.getOrNull()
    }
}
