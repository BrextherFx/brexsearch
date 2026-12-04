package com.brexther.brexsearch

import android.app.Application
import com.brexther.brexsearch.data.BrowserRepository
import com.brexther.brexsearch.data.VaultStorage

class BrexSearchApp : Application() {
    lateinit var repository: BrowserRepository
        private set

    lateinit var vault: VaultStorage
        private set

    override fun onCreate() {
        super.onCreate()
        repository = BrowserRepository(this)
        vault = VaultStorage(this)
    }
}
