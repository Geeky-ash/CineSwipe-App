package com.webdose.cineswipe;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Uses the system browser for Google OAuth and returns the PKCE code to the app. */
@CapacitorPlugin(name = "NativeAuth")
public class NativeAuthPlugin extends Plugin {
    @PluginMethod
    public void open(PluginCall call) {
        String url = call.getString("url");
        if (url == null) {
            call.reject("Missing authorization URL");
            return;
        }
        Uri uri = Uri.parse(url);
        // Only the project's HTTPS authorization endpoint can open from this plugin.
        if (!"https".equals(uri.getScheme())
                || !"qjbcrcxldqwwktsizvkk.supabase.co".equals(uri.getHost())
                || !"/auth/v1/authorize".equals(uri.getPath())
                || uri.getUserInfo() != null || uri.getPort() != -1) {
            call.reject("Invalid authorization URL");
            return;
        }
        try {
            getActivity().startActivity(new Intent(Intent.ACTION_VIEW, uri));
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("No browser is available for Google sign-in.");
        }
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        if (!Intent.ACTION_VIEW.equals(intent.getAction())) return;
        Uri uri = intent.getData();
        if (uri == null || !"com.webdose.cineswipe".equals(uri.getScheme())
                || !"auth".equals(uri.getHost()) || !"/callback".equals(uri.getPath())) return;
        JSObject result = new JSObject();
        result.put("url", uri.toString());
        // BridgeActivity also calls onNewIntent on cold start. Retain until JS listens.
        notifyListeners("authCallback", result, true);
    }
}
