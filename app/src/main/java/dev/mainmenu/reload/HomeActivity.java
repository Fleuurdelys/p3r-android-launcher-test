package dev.mainmenu.reload;

import android.app.Activity;
import android.app.AppOpsManager;
import android.app.usage.UsageStats;
import android.app.usage.UsageStatsManager;
import android.content.*;
import android.content.pm.*;
import android.graphics.*;
import android.graphics.drawable.Drawable;
import android.media.*;
import android.os.*;
import android.provider.Settings;
import android.util.LruCache;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import org.json.*;
import java.io.*;
import java.text.Collator;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

public class HomeActivity extends Activity {
    private WebView web;
    private LauncherApps launcher;
    private UserManager users;
    private MenuAudio audio;
    private SharedPreferences prefs;
    private boolean ready, resumed, listening;
    private final ExecutorService catalogWorker = Executors.newSingleThreadExecutor();
    private final AtomicInteger revision = new AtomicInteger();
    private volatile Map<String, LauncherActivityInfo> activities = Collections.emptyMap();
    private String catalog = "[]";
    private final LruCache<String, byte[]> icons = new LruCache<String, byte[]>(2 * 1024 * 1024) {
        protected int sizeOf(String key, byte[] value) { return value.length; }
    };

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        launcher = getSystemService(LauncherApps.class);
        users = getSystemService(UserManager.class);
        prefs = getSharedPreferences("menu", MODE_PRIVATE);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        audio = new MenuAudio(this);
        web = new WebView(this);
        web.setSoundEffectsEnabled(false);
        web.setBackgroundColor(0xff081450);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(0xff081450);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets safe = insets.getInsets(WindowInsets.Type.navigationBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime() | WindowInsets.Type.captionBar());
                v.setPadding(safe.left, safe.top, safe.right, safe.bottom);
                return insets;
            });
        }
        frame.addView(web); setContentView(frame);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        web.setHorizontalScrollBarEnabled(false); web.setVerticalScrollBarEnabled(false);
        boolean debug = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        WebView.setWebContentsDebuggingEnabled(debug);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) { return true; }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                android.net.Uri uri = request.getUrl();
                if ("https".equals(uri.getScheme()) && "icons.reload.invalid".equals(uri.getHost()))
                    return icon(uri.getLastPathSegment());
                if ("file".equals(uri.getScheme()) && uri.getPath() != null && uri.getPath().startsWith("/android_asset/")) return null;
                return new WebResourceResponse("text/plain", "UTF-8", new ByteArrayInputStream(new byte[0]));
            }
            @Override public void onPageFinished(WebView view, String url) {
                ready = true;
                pushCatalog();
                activeChanged();
            }
        });
        web.addJavascriptInterface(new Bridge(), "Phone");
        web.loadUrl("file:///android_asset/index.html");
    }

    private WebResourceResponse icon(String id) {
        byte[] bytes = icons.get(id);
        LauncherActivityInfo app = activities.get(id);
        if (bytes == null && app != null) {
            try {
                Drawable drawable = packIcon(app.getComponentName());
                if (drawable == null) drawable = app.getBadgedIcon(160);
                Bitmap bmp = Bitmap.createBitmap(80, 80, Bitmap.Config.ARGB_8888);
                drawable.setBounds(0, 0, 80, 80); drawable.draw(new Canvas(bmp));
                ByteArrayOutputStream stream = new ByteArrayOutputStream();
                bmp.compress(Bitmap.CompressFormat.PNG, 100, stream); bmp.recycle();
                bytes = stream.toByteArray(); icons.put(id, bytes);
            } catch (RuntimeException ignored) { /* A package may be removed during decoding. */ }
        }
        WebResourceResponse response = new WebResourceResponse("image/png", null,
                new ByteArrayInputStream(bytes == null ? new byte[0] : bytes));
        response.setResponseHeaders(Collections.singletonMap("Cache-Control", "no-store"));
        return response;
    }

    private String loadedPack;
    private final Map<String, String> packNames = new HashMap<>();

    /** Icon from the chosen ADW/Nova icon pack, or null to keep the original. */
    private synchronized Drawable packIcon(ComponentName name) {
        String pack = prefs.getString("iconPack", "");
        if (pack.isEmpty()) return null;
        try {
            android.content.res.Resources res = getPackageManager().getResourcesForApplication(pack);
            if (!pack.equals(loadedPack)) {
                packNames.clear();
                int xml = res.getIdentifier("appfilter", "xml", pack);
                org.xmlpull.v1.XmlPullParser parser;
                if (xml != 0) parser = res.getXml(xml);
                else {
                    parser = android.util.Xml.newPullParser();
                    parser.setInput(res.getAssets().open("appfilter.xml"), null);
                }
                for (int e = parser.next(); e != org.xmlpull.v1.XmlPullParser.END_DOCUMENT; e = parser.next()) {
                    if (e == org.xmlpull.v1.XmlPullParser.START_TAG && "item".equals(parser.getName()))
                        packNames.put(parser.getAttributeValue(null, "component"),
                                parser.getAttributeValue(null, "drawable"));
                }
                loadedPack = pack;
            }
            String drawable = packNames.get(name.toString());
            int id = drawable == null ? 0 : res.getIdentifier(drawable, "drawable", pack);
            return id == 0 ? null : res.getDrawable(id, null);
        } catch (Exception e) { return null; }
    }

    private void askDeviceLock() {
        if (Build.VERSION.SDK_INT >= 30) {
            new android.hardware.biometrics.BiometricPrompt.Builder(this).setTitle("Reload Home")
                    .setAllowedAuthenticators(
                            android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_WEAK
                            | android.hardware.biometrics.BiometricManager.Authenticators.DEVICE_CREDENTIAL)
                    .build().authenticate(new CancellationSignal(), getMainExecutor(),
                    new android.hardware.biometrics.BiometricPrompt.AuthenticationCallback() {
                        @Override public void onAuthenticationSucceeded(
                                android.hardware.biometrics.BiometricPrompt.AuthenticationResult result) {
                            js("unlocked()");
                        }
                    });
        } else {
            Intent ask = getSystemService(android.app.KeyguardManager.class)
                    .createConfirmDeviceCredentialIntent("Reload Home", null);
            if (ask != null) startActivityForResult(ask, 7);
        }
    }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == 7 && result == RESULT_OK && ready) js("unlocked()");
    }

    private boolean usageAllowed() {
        AppOpsManager ops = getSystemService(AppOpsManager.class);
        return ops != null && ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS,
                android.os.Process.myUid(), getPackageName()) == AppOpsManager.MODE_ALLOWED;
    }

    private Map<String, UsageStats> recentPackages() {
        if (!usageAllowed()) return Collections.emptyMap();
        try {
            JSONObject settings = new JSONObject(prefs.getString("state", "{}"));
            if (!settings.optBoolean("recentEnabled", true) || !settings.optBoolean("drawerEnabled", true))
                return Collections.emptyMap();
            long now = System.currentTimeMillis();
            UsageStatsManager usage = getSystemService(UsageStatsManager.class);
            if (usage == null) return Collections.emptyMap();
            Map<String, UsageStats> stats = usage.queryAndAggregateUsageStats(now - TimeUnit.DAYS.toMillis(90), now);
            return stats == null ? Collections.emptyMap() : stats;
        } catch (JSONException | SecurityException | IllegalStateException ignored) {
            return Collections.emptyMap();
        }
    }

    private void refresh() {
        int ticket = revision.incrementAndGet();
        catalogWorker.execute(() -> {
            if (ticket != revision.get()) return;
            Map<String, LauncherActivityInfo> indexed = new LinkedHashMap<>();
            List<JSONObject> rows = new ArrayList<>();
            Map<String, UsageStats> usage = recentPackages();
            SharedPreferences launches = getSharedPreferences("launches", MODE_PRIVATE);
            for (UserHandle user : launcher.getProfiles()) {
                long serial = users.getSerialNumberForUser(user);
                try {
                    for (LauncherActivityInfo info : launcher.getActivityList(null, user)) {
                        ComponentName name = info.getComponentName();
                        if (getPackageName().equals(name.getPackageName())) continue;
                        String id = serial + ":" + name.flattenToShortString();
                        if (indexed.put(id, info) != null) continue;
                        JSONObject row = new JSONObject();
                        row.put("id", id); row.put("label", info.getLabel().toString());
                        row.put("pkg", name.getPackageName());
                        row.put("profile", !user.equals(android.os.Process.myUserHandle()));
                        row.put("lastLaunch", launches.getLong(id, 0));
                        UsageStats stats = row.getBoolean("profile") ? null : usage.get(name.getPackageName());
                        row.put("packageUsed", stats == null ? 0 : stats.getLastTimeUsed());
                        rows.add(row);
                    }
                } catch (SecurityException | IllegalStateException | JSONException ignored) { /* Profile unavailable. */ }
            }
            Collator order = Collator.getInstance();
            rows.sort((a, b) -> order.compare(a.optString("label"), b.optString("label")));
            String data = new JSONArray(rows).toString();
            runOnUiThread(() -> {
                if (isDestroyed() || ticket != revision.get()) return;
                activities = indexed; catalog = data; pushCatalog();
            });
        });
    }

    private final LauncherApps.Callback packages = new LauncherApps.Callback() {
        private void changed() { icons.evictAll(); refresh(); }
        public void onPackageRemoved(String p, UserHandle u) { changed(); }
        public void onPackageAdded(String p, UserHandle u) { changed(); }
        public void onPackageChanged(String p, UserHandle u) { changed(); }
        public void onPackagesAvailable(String[] p, UserHandle u, boolean replacing) { changed(); }
        public void onPackagesUnavailable(String[] p, UserHandle u, boolean replacing) { changed(); }
    };
    private void pushCatalog() { if (ready) js("receiveApps(" + JSONObject.quote(catalog) + ")"); }
    private void activeChanged() { if (ready) js("setForeground(" + resumed + ")"); }
    private void js(String code) { web.evaluateJavascript(code, null); }
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent); setIntent(intent);
        if (ready && Intent.ACTION_MAIN.equals(intent.getAction())) js("goHome()");
    }
    @Override protected void onResume() {
        super.onResume(); resumed = true;
        if (MediaListener.active == null) try {
            android.service.notification.NotificationListenerService.requestRebind(
                    new ComponentName(this, MediaListener.class));
        } catch (RuntimeException ignored) { /* Access not granted yet. */ } audio.setForeground(true); web.onResume(); activeChanged();
        launcher.registerCallback(packages); listening = true; refresh();
    }
    @Override protected void onPause() {
        resumed = false; audio.setForeground(false); activeChanged(); web.onPause();
        if (listening) { launcher.unregisterCallback(packages); listening = false; }
        super.onPause();
    }
    @Override public void onBackPressed() { if (ready) js("goBack()"); }
    @Override protected void onDestroy() {
        ready = false; catalogWorker.shutdownNow(); audio.release(); web.destroy(); super.onDestroy();
    }

    private volatile String lastPlaying = "";
    private volatile long lastPlayingAt;

    private final class Bridge {
        @JavascriptInterface public String preferences() { return prefs.getString("state", "{}"); }
        @JavascriptInterface public void save(String state) { prefs.edit().putString("state", state).apply(); }
        @JavascriptInterface public void sound(String name) {
            runOnUiThread(() -> { if (!isDestroyed()) audio.play(name); });
        }
        @JavascriptInterface public void backgroundSound(boolean enabled) {
            runOnUiThread(() -> { if (!isDestroyed()) audio.setAmbientEnabled(enabled); });
        }
        @JavascriptInterface public void launch(String id) {
            runOnUiThread(() -> {
                LauncherActivityInfo info = activities.get(id);
                try {
                    if (info == null) throw new ActivityNotFoundException();
                    launcher.startMainActivity(info.getComponentName(), info.getUser(), null, null);
                    getSharedPreferences("launches", MODE_PRIVATE).edit()
                            .putLong(id, System.currentTimeMillis()).apply();
                } catch (RuntimeException e) {
                    Toast.makeText(HomeActivity.this, "This app is unavailable", Toast.LENGTH_SHORT).show();
                    refresh();
                }
            });
        }
        private android.media.session.MediaController player() {
            try {
                android.media.session.MediaSessionManager manager =
                        getSystemService(android.media.session.MediaSessionManager.class);
                List<android.media.session.MediaController> list = manager.getActiveSessions(
                        new ComponentName(HomeActivity.this, MediaListener.class));
                for (android.media.session.MediaController c : list)
                    if (playing(c)) {
                        lastPlaying = c.getPackageName();
                        lastPlayingAt = android.os.SystemClock.elapsedRealtime();
                        return c;
                    }
                for (android.media.session.MediaController c : list)
                    if (hasNotification(c.getPackageName())) return c;
                return null;
            } catch (SecurityException e) { return null; }
        }
        /** A paused player only counts while its media notification is still there. */
        private boolean hasNotification(String pkg) {
            MediaListener listener = MediaListener.active;
            // Logo após atualizar o app o serviço ainda está reconectando.
            if (listener == null) return true;
            if (pkg.equals(lastPlaying) && android.os.SystemClock.elapsedRealtime() - lastPlayingAt < 60000) return true;
            try {
                for (android.service.notification.StatusBarNotification n : listener.getActiveNotifications())
                    if (n.getPackageName().equals(pkg)) return true;
            } catch (RuntimeException e) { return true; }
            return false;
        }
        private boolean playing(android.media.session.MediaController c) {
            android.media.session.PlaybackState s = c.getPlaybackState();
            return s != null && s.getState() == android.media.session.PlaybackState.STATE_PLAYING;
        }
        private long position(android.media.session.MediaController c) {
            android.media.session.PlaybackState s = c.getPlaybackState();
            if (s == null) return 0;
            long at = s.getPosition();
            if (playing(c)) at += (long) ((android.os.SystemClock.elapsedRealtime()
                    - s.getLastPositionUpdateTime()) * s.getPlaybackSpeed());
            return Math.max(0, at);
        }
        @JavascriptInterface public String media() {
            android.media.session.MediaController c = player();
            MediaMetadata data = c == null ? null : c.getMetadata();
            if (data == null) return "";
            try {
                return new JSONObject()
                        .put("title", data.getString(MediaMetadata.METADATA_KEY_TITLE))
                        .put("artist", data.getString(MediaMetadata.METADATA_KEY_ARTIST))
                        .put("playing", playing(c))
                        .put("duration", data.getLong(MediaMetadata.METADATA_KEY_DURATION))
                        .put("position", position(c)).toString();
            } catch (JSONException e) { return ""; }
        }
        @JavascriptInterface public String mediaArt() {
            android.media.session.MediaController c = player();
            MediaMetadata data = c == null ? null : c.getMetadata();
            if (data == null) return "";
            Bitmap art = data.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART);
            if (art == null) art = data.getBitmap(MediaMetadata.METADATA_KEY_ART);
            if (art == null) return "";
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            Bitmap.createScaledBitmap(art, 400, 400, true).compress(Bitmap.CompressFormat.JPEG, 85, out);
            return "data:image/jpeg;base64," + android.util.Base64.encodeToString(out.toByteArray(), android.util.Base64.NO_WRAP);
        }
        @JavascriptInterface public void mediaControl(String command) {
            android.media.session.MediaController c = player();
            if (c == null) return;
            if (command.equals("next")) c.getTransportControls().skipToNext();
            else if (command.equals("previous")) c.getTransportControls().skipToPrevious();
            else if (playing(c)) c.getTransportControls().pause();
            else c.getTransportControls().play();
        }
        @JavascriptInterface public void openNotificationAccess() {
            runOnUiThread(() -> {
                try { startActivity(new Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS")); }
                catch (ActivityNotFoundException e) { startActivity(new Intent(Settings.ACTION_SETTINGS)); }
            });
        }
        @JavascriptInterface public String iconPacks() {
            Map<String, String> found = new LinkedHashMap<>();
            PackageManager pm = getPackageManager();
            for (String action : new String[] {"org.adw.launcher.THEMES", "com.novalauncher.THEME"})
                for (ResolveInfo r : pm.queryIntentActivities(new Intent(action), 0))
                    found.put(r.activityInfo.packageName,
                            r.activityInfo.applicationInfo.loadLabel(pm).toString());
            JSONObject packs = new JSONObject(found);
            return packs.toString();
        }
        @JavascriptInterface public String iconPack() { return prefs.getString("iconPack", ""); }
        @JavascriptInterface public void setIconPack(String pack) {
            prefs.edit().putString("iconPack", pack).commit();
            icons.evictAll();
            runOnUiThread(() -> web.clearCache(true));
        }
        @JavascriptInterface public String lockMode() { return prefs.getString("lockMode", ""); }
        @JavascriptInterface public boolean hasDeviceLock() {
            return getSystemService(android.app.KeyguardManager.class).isDeviceSecure();
        }
        @JavascriptInterface public void useDeviceLock() { prefs.edit().putString("lockMode", "device").apply(); }
        @JavascriptInterface public void setPassword(String password) {
            String salt = UUID.randomUUID().toString();
            prefs.edit().putString("lockSalt", salt).putString("lockHash", hash(salt + password))
                    .putString("lockMode", "password").apply();
        }
        @JavascriptInterface public boolean checkPassword(String password) {
            return hash(prefs.getString("lockSalt", "") + password).equals(prefs.getString("lockHash", null));
        }
        private String hash(String text) {
            try {
                byte[] bytes = java.security.MessageDigest.getInstance("SHA-256")
                        .digest(text.getBytes(java.nio.charset.StandardCharsets.UTF_8));
                return android.util.Base64.encodeToString(bytes, android.util.Base64.NO_WRAP);
            } catch (java.security.NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
        }
        @JavascriptInterface public void unlockDevice() { runOnUiThread(HomeActivity.this::askDeviceLock); }
        @JavascriptInterface public int battery() {
            return ((android.os.BatteryManager) getSystemService(BATTERY_SERVICE))
                    .getIntProperty(android.os.BatteryManager.BATTERY_PROPERTY_CAPACITY);
        }
        @JavascriptInterface public void appInfo(String id) { manage(id, false); }
        @JavascriptInterface public void uninstall(String id) { manage(id, true); }
        private void manage(String id, boolean remove) {
            runOnUiThread(() -> {
                LauncherActivityInfo info = activities.get(id);
                if (info == null) return;
                try {
                    // Work profile apps are removed from their details screen.
                    if (remove && info.getUser().equals(android.os.Process.myUserHandle())) {
                        startActivity(new Intent(Intent.ACTION_DELETE, android.net.Uri.fromParts(
                                "package", info.getComponentName().getPackageName(), null)));
                    } else {
                        launcher.startAppDetailsActivity(info.getComponentName(), info.getUser(), null, null);
                    }
                } catch (RuntimeException e) {
                    Toast.makeText(HomeActivity.this, "Action unavailable", Toast.LENGTH_SHORT).show();
                }
            });
        }
        @JavascriptInterface public boolean hasUsageAccess() { return usageAllowed(); }
        @JavascriptInterface public void refreshApps() { runOnUiThread(() -> { if (!isDestroyed()) refresh(); }); }
        @JavascriptInterface public void openUsageAccess() {
            runOnUiThread(() -> {
                try { startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)); }
                catch (ActivityNotFoundException e) {
                    Toast.makeText(HomeActivity.this, "Usage access settings unavailable", Toast.LENGTH_SHORT).show();
                }
            });
        }
        @JavascriptInterface public void defaultHome() {
            runOnUiThread(() -> {
                try { startActivity(new Intent(Settings.ACTION_HOME_SETTINGS)); }
                catch (ActivityNotFoundException e) { startActivity(new Intent(Settings.ACTION_SETTINGS)); }
            });
        }
    }
}
