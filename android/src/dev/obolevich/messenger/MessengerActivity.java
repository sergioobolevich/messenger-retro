// Modern Times MSN · Messenger Retro para Android — Hecho por Sergio Obolevich · https://sergio.obolevich.dev
package dev.obolevich.messenger;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.*;
import android.content.*;
import android.content.res.Configuration;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.util.*;
import org.json.JSONObject;

/** Interfaz empaquetada localmente. La única ruta HTTP del cliente es el BOSH de XP. */
public final class MessengerActivity extends Activity {
    private static final String HOST = Deployment.HOST;
    private static final String ORIGIN = "https://" + HOST;
    private static final String HOME = ORIGIN + "/";
    private static final int MEDIA = 41, NOTIFY = 42, NOTICE = 75;
    private static final String CHANNEL = "msn_messages_v1";
    private static final int MAX_ATTACHMENT = 8 * 1024 * 1024;
    private WebView web;
    private WebMessagePort port;
    private DocumentPicker picker;
    private PermissionRequest pending;
    private ByteArrayOutputStream buffer;
    private int size;
    private String name, mime;
    private boolean visible;
    private NotificationManager notifications;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Runnable expire = this::discard;

    private String localized(int id) {
        String selected=getSharedPreferences("language",MODE_PRIVATE).getString("ui",null);
        if (!"es".equals(selected) && !"en".equals(selected)) return getString(id);
        Configuration conf=new Configuration(getResources().getConfiguration());
        conf.setLocale(new Locale(selected));
        return createConfigurationContext(conf).getString(id);
    }
    static boolean sameHost(Uri u) {
        return u != null && "https".equals(u.getScheme()) && HOST.equals(u.getEncodedAuthority());
    }
    static String mimeFor(String file) {
        switch(file.substring(file.lastIndexOf('.')+1).toLowerCase(Locale.ROOT)) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "svg": return "image/svg+xml";
            case "woff2": return "font/woff2";
            case "ttf": return "font/ttf";
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "webp": return "image/webp";
            case "gif": return "image/gif";
            case "mp3": return "audio/mpeg";
            case "wav": return "audio/wav";
            case "webm": return "video/webm";
            default: return null;
        }
    }
    private static WebResourceResponse reject() {
        return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",
                Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(new byte[0]));
    }
    private final class LocalClient extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!sameHost(u) || u.getQuery()!=null) return reject();
            String path = u.getEncodedPath();
            if (!r.isForMainFrame() && "/http-bind".equals(path) && "POST".equals(r.getMethod())) return null;
            if (!"GET".equals(r.getMethod()) || path==null || !path.startsWith("/") || path.contains("..")
                    || !path.matches("/[a-zA-Z0-9._/+-]*")) return reject();
            if (r.isForMainFrame() && !"/".equals(path)) return reject();
            String file = "/".equals(path) ? "index.html" : path.substring(1);
            String type = mimeFor(file);
            if (type==null) return reject();
            try {
                String charset = type.startsWith("text/") || type.equals("application/json") ? "UTF-8" : null;
                Map<String,String> headers = new HashMap<>();
                headers.put("Cache-Control","no-store");
                headers.put("X-Content-Type-Options","nosniff");
                return new WebResourceResponse(type,charset,200,"OK",headers,getAssets().open(file));
            } catch (IOException ex) { return reject(); }
        }
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            return !HOME.equals(req.getUrl().toString());
        }
        @Override public void onPageFinished(WebView v,String url) {
            if (web!=v || !HOME.equals(url)) return;
            if(port==null) {
                WebMessagePort[] pair = v.createWebMessageChannel();
                port = pair[0];
                port.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
                    @Override public void onMessage(WebMessagePort p, WebMessage m) {
                        if (p==port && web!=null) handle(m.getData());
                    }
                });
                v.postWebMessage(new WebMessage("retro:android:1",new WebMessagePort[]{pair[1]}),Uri.parse(ORIGIN));
            }
            v.evaluateJavascript("!!document.querySelector('.main, .login')",ok->{
                if(v==web && "false".equals(ok) && !isFinishing()) {
                    new AlertDialog.Builder(MessengerActivity.this)
                        .setTitle("Messenger Retro")
                        .setMessage(localized(R.string.load_error))
                        .setPositiveButton(localized(R.string.retry),(d,b)->recreate())
                        .setNegativeButton(localized(R.string.close),(d,b)->finish()).show();
                }
            });
        }
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail details) {
            if(v.getParent() instanceof ViewGroup)((ViewGroup)v.getParent()).removeView(v);
            web=null;
            v.destroy();
            if(!isFinishing())new AlertDialog.Builder(MessengerActivity.this)
                .setTitle(localized(R.string.restart_title)).setMessage(localized(R.string.restart_message))
                .setPositiveButton(localized(R.string.restart),(d,b)->recreate())
                .setNegativeButton(localized(R.string.close),(d,b)->finish()).setCancelable(false).show();
            return true;
        }
    }
    @SuppressLint("SetJavaScriptEnabled")
    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        picker=new DocumentPicker(this);
        notifications=getSystemService(NotificationManager.class);
        NotificationChannel ch=new NotificationChannel(CHANNEL,localized(R.string.notification_channel),NotificationManager.IMPORTANCE_DEFAULT);
        ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        notifications.createNotificationChannel(ch);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(9,74,175));
        if(Build.VERSION.SDK_INT>=30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets edges = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(edges.left,edges.top,edges.right,edges.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        web=new WebView(this);
        root.addView(web,new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        web.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        web.setBackgroundColor(Color.rgb(226,238,255));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setGeolocationEnabled(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setSafeBrowsingEnabled(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.setWebViewClient(new LocalClient());
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> callback,FileChooserParams opts) {
                if(!HOME.equals(v.getUrl()) || !visible) { callback.onReceiveValue(null);return true; }
                return picker.select(callback,opts);
            }
            @Override public void onPermissionRequest(PermissionRequest req) { requestMedia(req); }
            @Override public void onPermissionRequestCanceled(PermissionRequest req) {if(pending==req)pending=null;}
        });
        web.loadUrl(HOME);
    }

    private void requestMedia(PermissionRequest request) {
        if(!sameHost(request.getOrigin()) || !visible || pending!=null || !HOME.equals(web.getUrl())) {
            request.deny();return;
        }
        ArrayList<String> need=new ArrayList<>();
        for(String item:request.getResources()) {
            String perm;
            if(PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(item))perm=Manifest.permission.CAMERA;
            else if(PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(item))perm=Manifest.permission.RECORD_AUDIO;
            else {request.deny();return;}
            if(checkSelfPermission(perm)!=PackageManager.PERMISSION_GRANTED)need.add(perm);
        }
        if(need.isEmpty()) request.grant(request.getResources());
        else {pending=request;requestPermissions(need.toArray(new String[0]),MEDIA);}
    }
    @Override public void onRequestPermissionsResult(int code,String[] perms,int[] results) {
        super.onRequestPermissionsResult(code,perms,results);
        if(code!=MEDIA || pending==null)return;
        PermissionRequest req=pending; pending=null;
        boolean allow=results.length>0 && results.length==perms.length && sameHost(req.getOrigin())
            && web!=null && HOME.equals(web.getUrl()) && !isFinishing();
        for(int result:results)allow &= result==PackageManager.PERMISSION_GRANTED;
        if(allow)req.grant(req.getResources());else req.deny();
    }
    private void askNotifications() {
        if(Build.VERSION.SDK_INT<33 || !visible || pending!=null ||
           checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED)return;
        SharedPreferences prefs=getSharedPreferences("alerts",MODE_PRIVATE);
        if(prefs.getBoolean("asked",false))return;
        prefs.edit().putBoolean("asked",true).apply();
        requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},NOTIFY);
    }
    private void incoming() {
        if(visible || !notifications.areNotificationsEnabled())return;
        if(Build.VERSION.SDK_INT>=33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
              !=PackageManager.PERMISSION_GRANTED)return;
        Intent intent=new Intent(this,MessengerActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent open=PendingIntent.getActivity(this,0,intent,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        Notification note=new Notification.Builder(this,CHANNEL)
            .setSmallIcon(R.drawable.ic_alert).setContentTitle("Messenger Retro")
            .setContentText(localized(R.string.notification_unread)).setContentIntent(open)
            .setCategory(Notification.CATEGORY_MESSAGE).setVisibility(Notification.VISIBILITY_PRIVATE)
            .setOnlyAlertOnce(true).setAutoCancel(true).build();
        notifications.notify(NOTICE,note);
    }
    private void discard() {
        ui.removeCallbacks(expire);
        buffer=null; name=mime=null;size=0;
    }
    private void handle(String raw) {
        try {
            if(raw==null || raw.length()>34000)throw new IllegalArgumentException();
            JSONObject obj=new JSONObject(raw);
            switch(obj.getString("event")) {
                case "ready":askNotifications();return;
                case "language":
                    String lang=obj.optString("value", "");
                    if("es".equals(lang)||"en".equals(lang))
                        getSharedPreferences("language",MODE_PRIVATE).edit().putString("ui",lang).apply();
                    return;
                case "incoming":incoming();return;
                case "clear":discard();notifications.cancel(NOTICE);return;
                case "begin":
                    discard();
                    int n=obj.getInt("size");
                    if(n<=0||n>MAX_ATTACHMENT) throw new IllegalArgumentException();
                    size=n;
                    name=obj.getString("name");mime=obj.getString("mime");
                    if(name.length()>80 || !mime.matches("image/(jpeg|png)|audio/wav|text/plain"))throw new IllegalArgumentException();
                    buffer=new ByteArrayOutputStream(Math.min(n,24576));
                    ui.postDelayed(expire,60000);
                    break;
                case "chunk":
                    byte[] part=Base64.decode(obj.getString("data"),Base64.NO_WRAP);
                    if(buffer==null||part.length==0||part.length>24576||part.length+buffer.size()>size)throw new IllegalArgumentException();
                    buffer.write(part,0,part.length);break;
                case "save":
                    if(buffer==null||buffer.size()!=size||!visible)throw new IllegalArgumentException();
                    picker.save(mime,name,buffer.toByteArray());discard();break;
                case "error":
                    discard();Toast.makeText(this,localized(R.string.save_error),Toast.LENGTH_LONG).show();return;
                default: return;
            }
            port.postMessage(new WebMessage("ok"));
        } catch(Exception ignored) {
            discard();
            if(port!=null)port.postMessage(new WebMessage("error"));
        }
    }
    @Override protected void onActivityResult(int code,int result,Intent data) {
        super.onActivityResult(code,result,data);
        picker.result(code,result,data);
    }
    @Override public void onBackPressed() {
        if(web==null){finish();return;}
        web.evaluateJavascript("typeof window.msnBack==='function' && window.msnBack()",used->{
            if(!"true".equals(used) && !isFinishing()) moveTaskToBack(true);
        });
    }
    @Override protected void onStart(){super.onStart();visible=true;notifications.cancel(NOTICE);}
    @Override protected void onStop(){visible=false;super.onStop();}
    @Override protected void onPause(){if(web!=null)web.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();}
    @Override protected void onDestroy(){
        visible=false;discard();
        if(picker!=null)picker.close();
        if(port!=null){port.close();port=null;}
        if(pending!=null){pending.deny();pending=null;}
        if(web!=null){
            if(web.getParent() instanceof ViewGroup)((ViewGroup)web.getParent()).removeView(web);
            web.destroy(); web=null;
        }
        super.onDestroy();
    }
}

