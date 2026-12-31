package com.sitechecklist.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;

@CapacitorPlugin(name = "FileSaver")
public class FileSaverPlugin extends Plugin {

    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("name");
        String type = call.getString("type");
        String data = call.getString("data");
        if (name == null || type == null || data == null) {
            call.reject("A file name, type, and contents are required");
            return;
        }

        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(type);
        intent.putExtra(Intent.EXTRA_TITLE, name);
        startActivityForResult(call, intent, "onPlaceChosen");
    }

    @ActivityCallback
    private void onPlaceChosen(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent chosen = result.getData();
        boolean selected = result.getResultCode() == Activity.RESULT_OK &&
            chosen != null && chosen.getData() != null;
        if (!selected) {
            JSObject response = new JSObject();
            response.put("saved", false);
            call.resolve(response);
            return;
        }

        Uri destination = chosen.getData();
        try (OutputStream output = getContext().getContentResolver().openOutputStream(destination)) {
            if (output == null) {
                call.reject("Could not open the selected location");
                return;
            }
            output.write(Base64.decode(call.getString("data", ""), Base64.DEFAULT));
            JSObject response = new JSObject();
            response.put("saved", true);
            call.resolve(response);
        } catch (Exception error) {
            call.reject("Could not save the file");
        }
    }
}
