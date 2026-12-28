package com.miguel.mediastore

import android.Manifest
import android.content.ContentUris
import android.content.pm.PackageManager
import android.os.Build
import android.provider.MediaStore
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

class MiguelMediaStoreModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("MiguelMediaStore")

    AsyncFunction("requestPermission") { promise: Promise ->
      val ctx = appContext.reactContext ?: run {
        promise.resolve(false); return@AsyncFunction
      }
      if (Build.VERSION.SDK_INT >= 33) {
        val ok = ctx.checkSelfPermission(Manifest.permission.READ_MEDIA_AUDIO) ==
          PackageManager.PERMISSION_GRANTED
        promise.resolve(ok)
      } else {
        val ok = ctx.checkSelfPermission(Manifest.permission.READ_EXTERNAL_STORAGE) ==
          PackageManager.PERMISSION_GRANTED
        promise.resolve(ok)
      }
    }

    AsyncFunction("queryAudio") { promise: Promise ->
      try {
        val ctx = appContext.reactContext ?: run {
          promise.resolve(listOf<Map<String, Any?>>()); return@AsyncFunction
        }
        val collection = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI
        val projection = arrayOf(
          MediaStore.Audio.Media._ID,
          MediaStore.Audio.Media.TITLE,
          MediaStore.Audio.Media.ARTIST,
          MediaStore.Audio.Media.DATA,
          MediaStore.Audio.Media.DURATION,
          MediaStore.Audio.Media.SIZE,
        )
        val rows = mutableListOf<Map<String, Any?>>()
        ctx.contentResolver.query(collection, projection, null, null,
          MediaStore.Audio.Media.TITLE + " ASC")?.use { cursor ->
          val idIdx = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media._ID)
          val titleIdx = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE)
          val artistIdx = cursor.getColumnIndex(MediaStore.Audio.Media.ARTIST)
          val dataIdx = cursor.getColumnIndex(MediaStore.Audio.Media.DATA)
          val durIdx = cursor.getColumnIndex(MediaStore.Audio.Media.DURATION)
          val sizeIdx = cursor.getColumnIndex(MediaStore.Audio.Media.SIZE)
          while (cursor.moveToNext()) {
            val id = cursor.getLong(idIdx)
            val uri = ContentUris.withAppendedId(collection, id).toString()
            val path = if (dataIdx >= 0) cursor.getString(dataIdx) ?: "" else ""
            val folder = if (path.isNotEmpty()) File(path).parentFile?.name ?: "Biblioteca" else "Biblioteca"
            rows.add(mapOf(
              "title" to (cursor.getString(titleIdx) ?: "Sin título"),
              "artist" to if (artistIdx >= 0) cursor.getString(artistIdx) else null,
              "uri" to uri,
              "folderName" to folder,
              "durationSec" to if (durIdx >= 0) cursor.getLong(durIdx) / 1000.0 else null,
              "sizeBytes" to if (sizeIdx >= 0) cursor.getLong(sizeIdx) else null,
            ))
          }
        }
        promise.resolve(rows)
      } catch (e: Exception) {
        promise.reject("MEDIASTORE_ERROR", e.message ?: "Error leyendo la biblioteca", e)
      }
    }
  }
}
