package io.github.egorka911.dutymotion.preview;
import android.app.Activity;
import android.hardware.biometrics.BiometricPrompt;
import android.os.Build;
import android.os.CancellationSignal;
import android.print.PrintManager;
import android.os.Bundle;
import android.content.*;
import android.net.Uri;
import android.provider.CalendarContract;
import android.security.keystore.*;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.ByteArrayInputStream;
import java.security.KeyStore;
import java.time.*;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import static java.nio.charset.StandardCharsets.UTF_8;

public final class MainActivity extends Activity {
 static final String HOME="https://appassets.androidplatform.net/index.html";
 static final String API="https://example.invalid/functions/v1/duty-mobile";
 WebView web;
 SharedPreferences prefs;
 String session="";
 private SecretKey key() throws Exception {
  KeyStore vault=KeyStore.getInstance("AndroidKeyStore");vault.load(null);
  if(vault.containsAlias("duty"))return (SecretKey)vault.getKey("duty",null);
  KeyGenerator gen=KeyGenerator.getInstance("AES","AndroidKeyStore");
  gen.init(new KeyGenParameterSpec.Builder("duty",KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
    .setBlockModes("GCM").setEncryptionPaddings("NoPadding").build());
  return gen.generateKey();
 }
 public final class Native {
  @JavascriptInterface public String token(){return session;}
  @JavascriptInterface public String user(){return session.isEmpty()?"":prefs.getString("id","");}
  @JavascriptInterface public void clear(){session="";prefs.edit().clear().apply();DayWidget.refresh(MainActivity.this);}
  @JavascriptInterface public boolean save(String value,String id){
   if(value==null||id==null||!id.matches("[0-9]{1,16}")||!value.matches("[0-9a-f]{64}"))return false;
   try{
    Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key());c.updateAAD(id.getBytes(UTF_8));
    byte[] data=c.doFinal(value.getBytes(UTF_8));
    if(!prefs.edit().putString("iv",Base64.encodeToString(c.getIV(),2)).putString("data",Base64.encodeToString(data,2)).putString("id",id).commit())return false;
    session=value;return true;
   }catch(Exception e){return false;}
  }
  @JavascriptInterface public void widget(String lines){
   if(lines==null||lines.length()>4096)return;
   prefs.edit().putString("week",lockEnabled()?"":lines).apply();
   DayWidget.refresh(MainActivity.this);
  }
  @JavascriptInterface public void darkBars(final boolean dark){
   runOnUiThread(new Runnable(){public void run(){
    int color=dark?0xff0c121c:0xfff4f8ff;
    getWindow().getDecorView().setBackgroundColor(color);
    web.setBackgroundColor(color);
    if(Build.VERSION.SDK_INT<35){
     getWindow().setStatusBarColor(color);
     getWindow().setNavigationBarColor(color);
    }
    if(Build.VERSION.SDK_INT>=30){
     WindowInsetsController c=getWindow().getInsetsController();
     if(c!=null){
      int mask=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
              |WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
      c.setSystemBarsAppearance(dark?0:mask,mask);
      return;
     }
    }
    View v=getWindow().getDecorView();
    int flags=View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
    v.setSystemUiVisibility((v.getSystemUiVisibility()&~flags)|(dark?0:flags));
   }});
  }
  @JavascriptInterface public boolean lockEnabled(){return prefs.getBoolean("lock",false);}
  @JavascriptInterface public void setLock(boolean enabled){
   runOnUiThread(new Runnable(){public void run(){
    if(Build.VERSION.SDK_INT<28){message("Требуется Android 9 или новее");return;}
    if(enabled)authenticate(true);
    else if(!locked){prefs.edit().putBoolean("lock",false).apply();getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);message("Блокировка отключена");notifyLock();}
   }});
  }
  @JavascriptInterface public void printReport(){
   runOnUiThread(new Runnable(){public void run(){if(!locked)((PrintManager)getSystemService(PRINT_SERVICE)).print("Duty",web.createPrintDocumentAdapter("Duty"),null);}});
  }
  @JavascriptInterface public void download(String name,String url){
   if(url==null||url.length()>16000000||!url.startsWith("data:"))return;
   runOnUiThread(new Runnable(){public void run(){
    if(locked||outgoing!=null)return;
    try{
     String mime=url.substring(5,url.indexOf(";base64,"));
     if(!mime.matches("image/(jpeg|png|webp)|application/(xml|pdf|json)"))return;
     outgoing=url;
     startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE,name),21);pickerUntil=android.os.SystemClock.elapsedRealtime()+30000;
    }catch(Exception e){outgoing=null;message("Не удалось сохранить файл");}
   }});
  }
  @JavascriptInterface public void openBot(){launch(new Intent(Intent.ACTION_VIEW,Uri.parse("https://example.invalid")));}
  @JavascriptInterface public void calendar(String date,String title){
   try{
    long day=LocalDate.parse(date).atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli();
    launch(new Intent(Intent.ACTION_INSERT,CalendarContract.Events.CONTENT_URI).putExtra(CalendarContract.Events.TITLE,title)
      .putExtra(CalendarContract.EXTRA_EVENT_ALL_DAY,true).putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME,day)
      .putExtra(CalendarContract.EXTRA_EVENT_END_TIME,day+86400000L));
   }catch(Exception ignored){}
  }
 }
 void launch(final Intent i){runOnUiThread(new Runnable(){public void run(){try{startActivity(i);}catch(Exception e){Toast.makeText(MainActivity.this,"Приложение не найдено",Toast.LENGTH_LONG).show();}}});}
 Channel channel;
 boolean isStoppedForUpdates;
 void notifyLock(){web.evaluateJavascript("window.dispatchEvent(new Event('duty-lock'))",null);}
 long pickerUntil;
 boolean locked,asking;
 String outgoing;
 ValueCallback<Uri[]> chooser;
 void message(String s){Toast.makeText(this,s,Toast.LENGTH_SHORT).show();}
 void authenticate(final boolean setup){
  if(asking||Build.VERSION.SDK_INT<28)return;
  asking=true;
  BiometricPrompt prompt=new BiometricPrompt.Builder(this).setTitle("Открыть Duty")
    .setNegativeButton("Отмена",getMainExecutor(),new DialogInterface.OnClickListener(){public void onClick(DialogInterface d,int w){asking=false;if(!setup)finish();}}).build();
  prompt.authenticate(new CancellationSignal(),getMainExecutor(),new BiometricPrompt.AuthenticationCallback(){
    public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result){
     asking=false;locked=false;
     getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
     prefs.edit().putBoolean("lock",true).remove("week").apply();
     DayWidget.refresh(MainActivity.this);
     web.setVisibility(View.VISIBLE);
     if(!setup)channel.resume();
     if(setup){message("Блокировка включена");notifyLock();}
    }
    public void onAuthenticationError(int code,CharSequence reason){
     asking=false;message(reason.toString());
     if(setup)return;
     if(code==BiometricPrompt.BIOMETRIC_ERROR_NO_BIOMETRICS||code==BiometricPrompt.BIOMETRIC_ERROR_HW_UNAVAILABLE||code==BiometricPrompt.BIOMETRIC_ERROR_LOCKOUT_PERMANENT){
      android.app.KeyguardManager manager=(android.app.KeyguardManager)getSystemService(KEYGUARD_SERVICE);
      Intent unlock=manager.createConfirmDeviceCredentialIntent("Duty","Подтвердите блокировку устройства");
      if(unlock!=null){asking=true;startActivityForResult(unlock,22);return;}
     }
     finish();
    }
  });
 }
 @Override protected void onStop(){
  if(prefs.getBoolean("lock",false)&&android.os.SystemClock.elapsedRealtime()>=pickerUntil){locked=true;web.setVisibility(View.INVISIBLE);}
  isStoppedForUpdates=true;
  super.onStop();
 }
 @Override protected void onResume(){
  super.onResume();
  if(pickerUntil>0&&android.os.SystemClock.elapsedRealtime()>=pickerUntil&&prefs.getBoolean("lock",false)){locked=true;web.setVisibility(View.INVISIBLE);}
  pickerUntil=0;
  isStoppedForUpdates=false;
  if(locked)authenticate(false);else channel.resume();
 }
 @Override protected void onActivityResult(int request,int result,Intent data){
  super.onActivityResult(request,result,data);
  if(request==22){
   asking=false;
   if(result!=RESULT_OK){finish();return;}
   locked=false;web.setVisibility(View.VISIBLE);
   return;
  }
  Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
  if(uri!=null&&!"content".equals(uri.getScheme()))uri=null;
  if(request==20&&chooser!=null){chooser.onReceiveValue(uri==null?null:new Uri[]{uri});chooser=null;}
  if(request==21&&outgoing!=null){
   final String encoded=outgoing;
   outgoing=null;
   final Uri dest=uri;
   if(dest!=null)new Thread(new Runnable(){public void run(){
    try(java.io.OutputStream out=getContentResolver().openOutputStream(dest)){
     out.write(Base64.decode(encoded.substring(encoded.indexOf(',')+1),Base64.DEFAULT));
    }catch(Exception e){runOnUiThread(new Runnable(){public void run(){message("Ошибка записи");}});}
   }}).start();
  }
 }
 @Override public void onCreate(Bundle b){
  super.onCreate(b);
  prefs=getSharedPreferences("duty",MODE_PRIVATE);
  if(prefs.contains("data"))try{
   Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,Base64.decode(prefs.getString("iv",""),2)));
   c.updateAAD(prefs.getString("id","").getBytes(UTF_8));
   session=new String(c.doFinal(Base64.decode(prefs.getString("data",""),2)),UTF_8);
  }catch(Exception e){prefs.edit().clear().apply();}
  FrameLayout root=new FrameLayout(this);
  if(android.os.Build.VERSION.SDK_INT>=35)root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener(){
    public WindowInsets onApplyWindowInsets(View v, WindowInsets w){
     android.graphics.Insets a=w.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
     v.setPadding(a.left,a.top,a.right,a.bottom);return WindowInsets.CONSUMED;
    }});
  web=new WebView(this);web.setBackgroundColor(0xffeaf3ff);
  WebSettings s=web.getSettings();s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setDomStorageEnabled(true);
  s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setJavaScriptEnabled(true);
  locked=prefs.getBoolean("lock",false);
  if(locked){web.setVisibility(View.INVISIBLE);getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);}
  web.setWebChromeClient(new WebChromeClient(){
   @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params){
    if(locked||chooser!=null)return false;
    chooser=callback;
    try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
     .setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"image/jpeg","image/png","image/webp","application/pdf","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),20);pickerUntil=android.os.SystemClock.elapsedRealtime()+30000;}
    catch(Exception e){chooser=null;return false;}
    return true;
   }
  });
  web.setWebViewClient(new WebViewClient(){
   @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return !HOME.equals(r.getUrl().toString());}
   @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
    String u=r.getUrl().toString();
    if(HOME.equals(u)&&r.isForMainFrame())try{return new WebResourceResponse("text/html","UTF-8",getAssets().open("index.html"));}catch(Exception ignored){}
    if("https://appassets.androidplatform.net/formats-41.js".equals(u)&&!r.isForMainFrame())try{
     return new WebResourceResponse("text/javascript","UTF-8",new java.util.zip.GZIPInputStream(getAssets().open("formats-41.js.gz")));
    }catch(java.io.IOException ignored){}
    if("https://appassets.androidplatform.net/ocr-4.js".equals(u)&&!r.isForMainFrame())try{
     return new WebResourceResponse("text/javascript","UTF-8",new java.util.zip.GZIPInputStream(getAssets().open("ocr-4.js.gz")));
    }catch(java.io.IOException ignored){}
    if(API.equals(u)&&!r.isForMainFrame())return null;
    return new WebResourceResponse("text/plain","utf-8",new ByteArrayInputStream(new byte[0]));
   }
  });
  web.addJavascriptInterface(new Native(),"DutyNative");
  channel=Channel.attach(this);
  root.addView(web,new FrameLayout.LayoutParams(-1,-1));setContentView(root);web.loadUrl(HOME);
 }
 @Override protected void onDestroy(){web.removeJavascriptInterface("DutyNative");web.destroy();super.onDestroy();}
}
