package app.beachwood.localguide;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.speech.tts.*;
import android.webkit.*;
import android.widget.Toast;
import java.util.Locale;

public class Guide extends Activity {
    private static final String ORIGIN="https://appassets.androidplatform.net";
    private WebView web;
    private TextToSpeech speech;
    private boolean ready, failed, paused;
    private String pending;
    private int pendingId;
    private GeolocationPermissions.Callback permission;
    private String locationOrigin;

    private boolean allowed(){
        return checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED;
    }
    @Override public void onRequestPermissionsResult(int code,String[] names,int[] results){
        super.onRequestPermissionsResult(code,names,results);
        if(code==42 && permission!=null){
            permission.invoke(locationOrigin,allowed(),false);
            permission=null;
        }
    }
    private void result(String id,boolean ok){
        runOnUiThread(()->{
            if(web!=null && id!=null && id.matches("[0-9]+"))
                web.evaluateJavascript("window.guideSpeechResult?.("+id+","+ok+")",null);
        });
    }
    private void read(String words,int id){
        if(failed || paused){result(""+id,false);return;}
        if(!ready){pending=words;pendingId=id;return;}
        if(speech.speak(words,TextToSpeech.QUEUE_FLUSH,null,""+id)==TextToSpeech.ERROR) result(""+id,false);
    }
    public class Voice {
        @JavascriptInterface public boolean locationAllowed(){return allowed();}
        @JavascriptInterface public void speak(String words,int id){
            runOnUiThread(()->{if(web!=null)read(words,id);});
        }
        @JavascriptInterface public void cancel(){
            runOnUiThread(()->{pending=null;if(speech!=null)speech.stop();});
        }
    }
    @Override protected void onCreate(Bundle state){
        super.onCreate(state);
        web=new WebView(this);
        setContentView(web);
        web.setOnApplyWindowInsetsListener((v,insets)->{
            v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
            return insets;
        });
        speech=new TextToSpeech(this,status->runOnUiThread(()->{
            if(web==null)return;
            ready=status==TextToSpeech.SUCCESS && speech.setLanguage(Locale.US)>=0;
            failed=!ready;
            if(pending!=null){String text=pending;pending=null;read(text,pendingId);}
        }));
        speech.setOnUtteranceProgressListener(new UtteranceProgressListener(){
            public void onStart(String id){}
            public void onDone(String id){result(id,true);}
            public void onError(String id){result(id,false);}
        });
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setGeolocationEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setUserAgentString(s.getUserAgentString()+" LocalGuide/1.0");
        web.addJavascriptInterface(new Voice(),"GuideVoice");
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback){
                if(!ORIGIN.equals(origin)&&!(ORIGIN+"/").equals(origin)){callback.invoke(origin,false,false);return;}
                if(allowed()){callback.invoke(origin,true,false);return;}
                permission=callback;locationOrigin=origin;
                requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},42);
            }
        });
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
                Uri uri=r.getUrl();
                if(r.isForMainFrame() && "https".equals(uri.getScheme())){
                    try{startActivity(new Intent(Intent.ACTION_VIEW,uri));}
                    catch(android.content.ActivityNotFoundException e){Toast.makeText(Guide.this,"Install a browser to open links",Toast.LENGTH_SHORT).show();}
                }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                Uri uri=r.getUrl();
                if(!ORIGIN.equals(uri.getScheme()+"://"+uri.getAuthority()))return null;
                String file=uri.getLastPathSegment();
                if(file==null||!file.matches("[a-z]+[.](html|js|css)"))return new WebResourceResponse("text/plain","UTF-8",null);
                String mime=file.endsWith(".js")?"application/javascript":file.endsWith(".css")?"text/css":"text/html";
                try{return new WebResourceResponse(mime,"UTF-8",getAssets().open(file));}
                catch(java.io.IOException e){return new WebResourceResponse("text/plain","UTF-8",null);}
            }
        });
        web.loadUrl(ORIGIN+"/index.html");
    }
    @Override protected void onResume(){super.onResume();paused=false;web.onResume();web.evaluateJavascript("window.guideResume?.()",null);}
    @Override protected void onStop(){
        paused=true;pending=null;speech.stop();
        web.evaluateJavascript("window.guidePause?.()",null);
        web.onPause();super.onStop();
    }
    @Override protected void onDestroy(){
        speech.shutdown();speech=null;web.destroy();web=null;super.onDestroy();
    }
}
