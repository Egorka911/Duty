package io.github.egorka911.dutymotion.team;

import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;

// Only grant the installer a read handle to the verified file.
public final class ApkProvider extends ContentProvider {
    static final String MIME = "application/vnd.android.package-archive";
    static Uri uri(Context c) { return Uri.parse("content://"+c.getPackageName()+".update/team.apk"); }
    static File file(Context c) { return new File(c.getCacheDir(),"team.apk"); }

    public boolean onCreate() { return true; }
    public String getType(Uri u) { return uri(getContext()).equals(u) ? MIME : null; }
    public ParcelFileDescriptor openFile(Uri u,String mode) throws FileNotFoundException {
        if (!"r".equals(mode) || getType(u)==null) throw new FileNotFoundException();
        return ParcelFileDescriptor.open(file(getContext()),ParcelFileDescriptor.MODE_READ_ONLY);
    }
    public Cursor query(Uri u,String[] cols,String s,String[] args,String order) {
        if (getType(u)==null) return null;
        if (cols==null) cols = new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE};
        MatrixCursor cursor = new MatrixCursor(cols);
        MatrixCursor.RowBuilder row = cursor.newRow();
        for (String col:cols) {
            if (OpenableColumns.DISPLAY_NAME.equals(col)) row.add("Duty-Team.apk");
            else if (OpenableColumns.SIZE.equals(col)) row.add(file(getContext()).length());
            else row.add(null);
        }
        return cursor;
    }
    public Uri insert(Uri u,ContentValues v) { throw new UnsupportedOperationException(); }
    public int delete(Uri u,String s,String[] a) { throw new UnsupportedOperationException(); }
    public int update(Uri u,ContentValues v,String s,String[] a) { throw new UnsupportedOperationException(); }
}
