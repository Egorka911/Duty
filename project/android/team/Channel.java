package io.github.egorka911.dutymotion.team;

import android.app.AlertDialog;
import android.content.*;
import android.content.pm.*;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import java.io.*;
import java.net.*;
import java.security.*;
import org.json.*;
import static java.nio.charset.StandardCharsets.UTF_8;

public final class Channel {
    private final MainActivity app;
    private final SharedPreferences preferences;
    private boolean running;
    private boolean manual;
    private boolean resumeInstall;
    private static final String INDEX = "https://api.github.com/repos/"+ReleasePolicy.REPO+"/releases?per_page=20";

    private Channel(MainActivity app) {
        this.app=app;
        preferences=app.getSharedPreferences("updates",Context.MODE_PRIVATE);
    }
    static Channel attach(MainActivity app) {
        Channel channel = new Channel(app);
        app.web.addJavascriptInterface(channel,"DutyUpdates");
        return channel;
    }
    void resume() {
        if (resumeInstall) {
            resumeInstall=false;
            if (app.getPackageManager().canRequestPackageInstalls()) install();
            else app.message("Установка не разрешена. Обновление отложено.");
            return;
        }
        File staged=ApkProvider.file(app);
        if(staged.exists()&&!running)try{
            if(code(app.getPackageManager().getPackageInfo(app.getPackageName(),0))>=preferences.getLong("stagedVersion",Long.MAX_VALUE))staged.delete();
        }catch(PackageManager.NameNotFoundException ignored){}
        long now=System.currentTimeMillis();
        long age=now-preferences.getLong("checked",0);
        long retry=now-preferences.getLong("attempt",0);
        if ((age<0 || age>=86400000L) && (retry<0 || retry>=3600000L)) start(false);
    }
    @JavascriptInterface public void check() { app.runOnUiThread(() -> start(true)); }

    private boolean visible() {
        return !app.isFinishing() && !app.isDestroyed() && !app.locked && !app.isStoppedForUpdates;
    }
    private void start(boolean requested) {
        if (!visible()) return;
        if (requested) {
            manual=true;
            app.message(running ? "Проверка уже идёт" : "Проверяю обновления…");
        }
        if (running) return;
        running=true;
        preferences.edit().putLong("attempt",System.currentTimeMillis()).apply();
        new Thread(() -> {
            try {
                String current=app.getPackageManager().getPackageInfo(app.getPackageName(),0).versionName;
                JSONArray releases=new JSONArray(index());
                JSONObject best=null;
                for (int i=0; i<releases.length(); i++) {
                    JSONObject item=releases.getJSONObject(i);
                    String tag=item.optString("tag_name");
                    if (item.optBoolean("draft") || item.optBoolean("prerelease")
                        || !ReleasePolicy.newer(tag,current)) continue;
                    current=tag.substring(6);
                    best=item;
                }
                final String version=current;
                final JSONObject asset=best==null ? null : findAsset(best);
                app.runOnUiThread(() -> {
                    running=false;
                    boolean notify=manual;
                    manual=false;
                    if (!visible()) return;
                    preferences.edit().putLong("checked",System.currentTimeMillis()).apply();
                    if (asset==null) {
                        if (notify) app.message("Новых версий Duty Team нет");
                        return;
                    }
                    new AlertDialog.Builder(app).setTitle("Duty Team "+version)
                        .setMessage("Скачать и проверить обновление? Для установки понадобится подтверждение Android.")
                        .setNegativeButton("Позже",null)
                        .setPositiveButton("Скачать",(d,w) -> download(asset,version)).show();
                });
            } catch (Exception e) {
                app.runOnUiThread(() -> {
                    running=false;
                    if (manual && visible()) app.message("Не удалось проверить релизы. Повтори позже.");
                    manual=false;
                });
            }
        }).start();
    }
    private static JSONObject findAsset(JSONObject release) throws Exception {
        JSONArray assets=release.getJSONArray("assets");
        for (int i=0; i<assets.length(); i++) {
            JSONObject a=assets.getJSONObject(i);
            if ("uploaded".equals(a.optString("state")) &&
                ReleasePolicy.asset(release.getString("tag_name"),a.optString("name"),
                    a.optString("browser_download_url"),a.optString("digest"),a.optLong("size"))) return a;
        }
        throw new IOException("Missing verified release asset");
    }
    private static HttpURLConnection connect(URL url) throws IOException {
        HttpURLConnection c=(HttpURLConnection)url.openConnection();
        c.setInstanceFollowRedirects(false);
        c.setConnectTimeout(10000);
        c.setReadTimeout(20000);
        c.setRequestProperty("User-Agent","Duty-Team-Android");
        return c;
    }
    private static String index() throws IOException {
        HttpURLConnection c=connect(new URL(INDEX));
        try {
            c.setRequestProperty("Accept","application/vnd.github+json");
            if (c.getResponseCode()!=200) throw new IOException();
            try (InputStream in=c.getInputStream(); ByteArrayOutputStream out=new ByteArrayOutputStream()) {
                copy(in,out,2*1024*1024);
                return new String(out.toByteArray(),UTF_8);
            }
        } finally { c.disconnect(); }
    }
    private static void copy(InputStream in,OutputStream out,long max) throws IOException {
        byte[] buffer=new byte[16384];
        for (int n;(n=in.read(buffer))!=-1;) {
            max-=n;
            if (max<0) throw new IOException("Size limit exceeded");
            out.write(buffer,0,n);
        }
    }
    private static void fetch(JSONObject asset,File tmp) throws Exception {
        URL url=new URL(asset.getString("browser_download_url"));
        long bytes=asset.getLong("size");
        for (int hop=0;hop<4 && ReleasePolicy.allowed(url);hop++) {
            HttpURLConnection c=connect(url);
            try {
                int status=c.getResponseCode();
                if (status==301 || status==302 || status==307 || status==308) {
                    url=new URL(url,c.getHeaderField("Location"));
                    continue;
                }
                if (status!=200) throw new IOException();
                MessageDigest hash=MessageDigest.getInstance("SHA-256");
                try (InputStream in=c.getInputStream();
                     OutputStream out=new DigestOutputStream(new FileOutputStream(tmp),hash)) {
                    copy(in,out,bytes);
                }
                StringBuilder hex=new StringBuilder("sha256:");
                for (byte b:hash.digest()) hex.append(String.format("%02x",b & 255));
                if (tmp.length()!=bytes || !hex.toString().equals(asset.getString("digest")))
                    throw new IOException("Digest mismatch");
                return;
            } finally { c.disconnect(); }
        }
        throw new IOException("Untrusted redirect");
    }
    @SuppressWarnings("deprecation")
    private static byte[] signer(PackageInfo p) {
        android.content.pm.Signature[] signatures=Build.VERSION.SDK_INT>=28 ?
            (p.signingInfo==null?null:p.signingInfo.getApkContentsSigners()) : p.signatures;
        return signatures!=null && signatures.length==1 ? signatures[0].toByteArray() : null;
    }
    @SuppressWarnings("deprecation")
    private static long code(PackageInfo p) {
        return Build.VERSION.SDK_INT>=28 ? p.getLongVersionCode() : p.versionCode;
    }
    @SuppressWarnings("deprecation")
    private long verify(File file,String version) throws Exception {
        PackageManager pm=app.getPackageManager();
        int flags=Build.VERSION.SDK_INT>=28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        PackageInfo apk=pm.getPackageArchiveInfo(file.getAbsolutePath(),flags);
        PackageInfo own=pm.getPackageInfo(app.getPackageName(),flags);
        if (apk==null || !ReleasePolicy.upgrade(apk.packageName,own.packageName,apk.versionName,
            version,code(apk),code(own),signer(apk),signer(own))) throw new IOException("Not a Team upgrade");
        return code(apk);
    }
    private void download(JSONObject asset,String version) {
        if (running) return;
        running=true;
        app.message("Загружаю Duty Team "+version);
        new Thread(() -> {
            File tmp=null;
            try {
                tmp=File.createTempFile("update-",".apk",app.getCacheDir());
                fetch(asset,tmp);
                long targetCode=verify(tmp,version);
                if (!tmp.renameTo(ApkProvider.file(app))) throw new IOException();
                preferences.edit().putLong("stagedVersion",targetCode).apply();
                app.runOnUiThread(() -> {
                    running=false;
                    if (!visible()) return;
                    if (app.getPackageManager().canRequestPackageInstalls()) install();
                    else new AlertDialog.Builder(app).setTitle("Обновление проверено")
                        .setMessage("Разреши установку приложений из Duty Team и вернись сюда.")
                        .setNegativeButton("Позже",null)
                        .setPositiveButton("Настройки",(d,w) -> {
                            resumeInstall=true;
                            app.launch(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                Uri.parse("package:"+app.getPackageName())));
                        }).show();
                });
            } catch (Exception e) {
                app.runOnUiThread(() -> {
                    running=false;
                    if (visible()) app.message("Ошибка загрузки или проверки APK. Установка отменена.");
                });
            } finally { if (tmp!=null) tmp.delete(); }
        }).start();
    }
    private void install() {
        app.launch(new Intent(Intent.ACTION_VIEW).setDataAndType(ApkProvider.uri(app),ApkProvider.MIME)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
    }
}
