package com.example.semly.services.sync

import com.example.semly.domain.model.SyncOperation

data class CloudSyncState(
    val isConfigured: Boolean = false,
    val providerName: String = "Supabase / Cloud Adapter (Pending Credentials)",
    val pendingOperationsCount: Int = 0,
    val lastSyncAttemptMillis: Long? = null,
    val statusMessage: String = "Local-first storage active. Cloud sync adapter ready for Supabase credentials."
)

/**
 * Clean abstraction for future cloud synchronization (Supabase PostgreSQL / Auth).
 * Never pretends cloud sync succeeded when backend credentials are unconfigured.
 */
interface CloudSyncService {
    suspend fun getSyncState(pendingOps: List<SyncOperation>): CloudSyncState
    suspend fun attemptSync(pendingOps: List<SyncOperation>): Result<String>
}

class LocalFirstCloudSyncService : CloudSyncService {
    override suspend fun getSyncState(pendingOps: List<SyncOperation>): CloudSyncState {
        return CloudSyncState(
            isConfigured = false,
            providerName = "Supabase PostgreSQL (Not Configured)",
            pendingOperationsCount = pendingOps.size,
            lastSyncAttemptMillis = null,
            statusMessage = "Running 100% offline-first on SQLite. ${pendingOps.size} local change(s) queued for future cloud sync."
        )
    }

    override suspend fun attemptSync(pendingOps: List<SyncOperation>): Result<String> {
        return Result.failure(
            IllegalStateException(
                "Cloud sync backend (Supabase URL & anon key) is not configured yet. All ${pendingOps.size} local change(s) remain safely stored on your device."
            )
        )
    }
}
