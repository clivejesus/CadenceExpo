package app.cadence.focus;

import android.app.AppOpsManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.provider.Settings;
import android.text.TextUtils;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "NativeBlocking")
public class NativeBlockingPlugin extends Plugin {
    static final String PREFS = "kade_native_blocking";
    static final String KEY_ACTIVE = "active";
    static final String KEY_RULES = "rules";

    @PluginMethod
    public void getStatus(PluginCall call) {
        JSObject result = baseStatus();
        call.resolve(result);
    }

    @PluginMethod
    public void requestPermissions(PluginCall call) {
        Context context = getContext();
        startActivityForResult(call, new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS), (result, data) -> {
            Intent accessibility = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
            context.startActivity(accessibility);
            call.resolve(baseStatus());
        });
    }

    @PluginMethod
    public void selectApps(PluginCall call) {
        JSObject result = baseStatus();
        result.put("authorized", result.getBool("authorized"));
        call.resolve(result);
    }

    @PluginMethod
    public void setRules(PluginCall call) {
        JSArray rules = call.getArray("rules", new JSArray());
        saveRules(rules);
        call.resolve(new JSObject().put("active", isActive()));
    }

    @PluginMethod
    public void startSession(PluginCall call) {
        JSArray rules = call.getArray("rules", new JSArray());
        saveRules(rules);
        prefs().edit().putBoolean(KEY_ACTIVE, true).apply();
        call.resolve(new JSObject().put("active", true));
    }

    @PluginMethod
    public void endSession(PluginCall call) {
        prefs().edit().putBoolean(KEY_ACTIVE, false).apply();
        call.resolve(new JSObject().put("active", false));
    }

    @PluginMethod
    public void pauseSession(PluginCall call) {
        prefs().edit().putBoolean(KEY_ACTIVE, false).apply();
        call.resolve(new JSObject().put("active", false));
    }

    @PluginMethod
    public void resumeSession(PluginCall call) {
        JSArray rules = call.getArray("rules", new JSArray());
        saveRules(rules);
        prefs().edit().putBoolean(KEY_ACTIVE, true).apply();
        call.resolve(new JSObject().put("active", true));
    }

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private boolean isActive() {
        return prefs().getBoolean(KEY_ACTIVE, false);
    }

    private void saveRules(JSArray rules) {
        prefs().edit().putString(KEY_RULES, rules.toString()).apply();
    }

    private JSObject baseStatus() {
        boolean usageAccess = hasUsageAccess();
        boolean accessibility = isAccessibilityEnabled();
        JSObject result = new JSObject();
        result.put("available", true);
        result.put("authorized", usageAccess && accessibility);
        result.put("usageAccess", usageAccess);
        result.put("accessibility", accessibility);
        result.put("active", isActive());
        if (!usageAccess) result.put("message", "Grant Usage Access, then enable Kade in Accessibility.");
        else if (!accessibility) result.put("message", "Enable Kade under Accessibility services.");
        else result.put("message", "Native app blocking is ready.");
        return result;
    }

    private boolean hasUsageAccess() {
        AppOpsManager appOps = (AppOpsManager) getContext().getSystemService(Context.APP_OPS_SERVICE);
        int mode = appOps.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS,
                android.os.Process.myUid(), getContext().getPackageName());
        return mode == AppOpsManager.MODE_ALLOWED;
    }

    private boolean isAccessibilityEnabled() {
        String expected = getContext().getPackageName() + "/" + NativeBlockingService.class.getName();
        String enabled = Settings.Secure.getString(getContext().getContentResolver(),
                Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        if (TextUtils.isEmpty(enabled)) return false;
        for (String component : enabled.split(":")) {
            if (component.equalsIgnoreCase(expected)) return true;
        }
        return false;
    }
}
