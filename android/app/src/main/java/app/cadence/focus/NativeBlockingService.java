package app.cadence.focus;

import android.accessibilityservice.AccessibilityService;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.accessibility.AccessibilityEvent;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.HashSet;
import java.util.Set;

public class NativeBlockingService extends AccessibilityService {
    private final Set<String> blockedPackages = new HashSet<>();

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event == null || event.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return;
        SharedPreferences prefs = getSharedPreferences(NativeBlockingPlugin.PREFS, Context.MODE_PRIVATE);
        if (!prefs.getBoolean(NativeBlockingPlugin.KEY_ACTIVE, false)) return;

        String packageName = event.getPackageName() == null ? "" : event.getPackageName().toString();
        if (packageName.isEmpty() || packageName.equals(getPackageName())) return;

        blockedPackages.clear();
        try {
            JSONArray rules = new JSONArray(prefs.getString(NativeBlockingPlugin.KEY_RULES, "[]"));
            for (int i = 0; i < rules.length(); i++) {
                JSONObject rule = rules.getJSONObject(i);
                if (!rule.optBoolean("enabled", true)) continue;
                String kind = rule.optString("kind", "");
                if ("app".equals(kind) || "schedule".equals(kind)) {
                    JSONArray appIds = rule.optJSONArray("appIds");
                    if (appIds != null) {
                        for (int j = 0; j < appIds.length(); j++) {
                            blockedPackages.addAll(packagesForApp(appIds.getString(j)));
                        }
                    }
                }
                if ("website".equals(kind)) {
                    blockedPackages.add("com.android.chrome");
                    blockedPackages.add("com.google.android.apps.chrome");
                    blockedPackages.add("org.mozilla.firefox");
                    blockedPackages.add("com.sec.android.app.sbrowser");
                }
            }
        } catch (Exception ignored) {
            return;
        }

        if (blockedPackages.contains(packageName)) {
            Intent intent = new Intent(this, MainActivity.class);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            startActivity(intent);
            performGlobalAction(GLOBAL_ACTION_HOME);
        }
    }

    @Override
    public void onInterrupt() {}

    private Set<String> packagesForApp(String appId) {
        Set<String> packages = new HashSet<>();
        switch (appId) {
            case "instagram": packages.add("com.instagram.android"); break;
            case "tiktok": packages.add("com.zhiliaoapp.musically"); packages.add("com.ss.android.ugc.trill"); break;
            case "youtube": packages.add("com.google.android.youtube"); break;
            case "x": packages.add("com.twitter.android"); break;
            case "reddit": packages.add("com.reddit.frontpage"); break;
            case "messages": packages.add("com.google.android.apps.messaging"); packages.add("com.android.mms"); break;
            default: break;
        }
        return packages;
    }
}
