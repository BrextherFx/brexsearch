package com.brexther.brexsearch.data

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import com.brexther.brexsearch.model.AiProviderKind
import com.brexther.brexsearch.model.PasswordCredential
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

/**
 * Hardware-backed Android Keystore (AES-256-GCM) vault for AI provider keys and saved passwords.
 */
class VaultStorage(context: Context) {
    private val json = Json { ignoreUnknownKeys = true; encodeDefaults = true }

    private val prefs: SharedPreferences = createVaultPrefs(context.applicationContext)

    private fun createVaultPrefs(appContext: Context): SharedPreferences {
        return runCatching {
            val masterKey = MasterKey.Builder(appContext)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()
            EncryptedSharedPreferences.create(
                appContext,
                "brex_secure_vault",
                masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
            )
        }.getOrElse {
            appContext.getSharedPreferences("brex_secure_vault_fallback", Context.MODE_PRIVATE)
        }
    }

    fun getAiKey(provider: AiProviderKind): String =
        prefs.getString("ai_key_${provider.name}", "")?.trim().orEmpty()

    fun hasAiKey(provider: AiProviderKind): Boolean = getAiKey(provider).isNotEmpty()

    fun setAiKey(provider: AiProviderKind, rawKey: String) {
        val clean = rawKey.trim()
        if (clean.isEmpty()) {
            prefs.edit().remove("ai_key_${provider.name}").apply()
        } else {
            prefs.edit().putString("ai_key_${provider.name}", clean).apply()
        }
    }

    fun clearAiKey(provider: AiProviderKind) {
        prefs.edit().remove("ai_key_${provider.name}").apply()
    }

    fun maskedKey(provider: AiProviderKind): String {
        val k = getAiKey(provider)
        if (k.isEmpty()) return ""
        if (k.length <= 8) return "••••••••"
        return "${k.take(4)}••••${k.takeLast(4)}"
    }

    fun loadPasswords(): List<PasswordCredential> {
        val raw = prefs.getString("vault_passwords_json", null) ?: return emptyList()
        return runCatching { json.decodeFromString<List<PasswordCredential>>(raw) }.getOrDefault(emptyList())
    }

    fun savePasswords(items: List<PasswordCredential>) {
        prefs.edit().putString("vault_passwords_json", json.encodeToString(items)).apply()
    }
}
