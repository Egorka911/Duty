package io.github.egorka911.dutymotion.preview;
import android.app.Activity;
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
  @JavascriptInterface public void clear(){session="";prefs.edit().clear().commit();}
  @JavascriptInterface public boolean save(String value,String id){
   if(value==null||id==null||!id.matches("[0-9]{1,16}")||!value.matches("[0-9a-f]{64}"))return false;
   try{
    Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key());c.updateAAD(id.getBytes(UTF_8));
    byte[] data=c.doFinal(value.getBytes(UTF_8));
    if(!prefs.edit().putString("iv",Base64.encodeToString(c.getIV(),2)).putString("data",Base64.encodeToString(data,2)).putString("id",id).commit())return false;
    session=value;return true;
   }catch(Exception e){return false;}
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
  web.setWebChromeClient(new WebChromeClient());
  web.setWebViewClient(new WebViewClient(){
   @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return !HOME.equals(r.getUrl().toString());}
   @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
    String u=r.getUrl().toString();
    if(HOME.equals(u)&&r.isForMainFrame())try{return new WebResourceResponse("text/html","UTF-8",getAssets().open("index.html"));}catch(Exception ignored){}
    if(API.equals(u)&&!r.isForMainFrame())return null;
    return new WebResourceResponse("text/plain","utf-8",new ByteArrayInputStream(new byte[0]));
   }
  });
  web.addJavascriptInterface(new Native(),"DutyNative");
  root.addView(web,new FrameLayout.LayoutParams(-1,-1));setContentView(root);web.loadUrl(HOME);
 }
 @Override protected void onDestroy(){web.removeJavascriptInterface("DutyNative");web.destroy();super.onDestroy();}
}
