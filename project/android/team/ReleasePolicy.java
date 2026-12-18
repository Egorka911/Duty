package io.github.egorka911.dutymotion.team;

import java.net.URL;
import java.util.Arrays;

final class ReleasePolicy {
    static final int MAX_BYTES = 32 * 1024 * 1024;
    static final String REPO = "Egorka911/Duty";
    static final String VERSION = "(0|[1-9][0-9]{0,5})";
    static final String TAG = "team-v" + VERSION + "[.]" + VERSION + "[.]" + VERSION;

    static boolean newer(String tag, String current) {
        if (!tag.matches(TAG) || !("team-v"+current).matches(TAG)) return false;
        String[] parts = tag.substring(6).split("[.]");
        String[] installed = current.split("[.]");
        for (int i=0; i<3; i++) {
            int diff = Integer.parseInt(parts[i]) - Integer.parseInt(installed[i]);
            if (diff != 0) return diff > 0;
        }
        return false;
    }

    static boolean asset(String tag, String name, String url, String digest, long size) {
        return tag.matches(TAG) && name.equals("Duty-Team-"+tag.substring(6)+".apk")
            && url.equals("https://github.com/"+REPO+"/releases/download/"+tag+"/"+name)
            && digest.matches("sha256:[0-9a-f]{64}") && size>0 && size<=MAX_BYTES;
    }

    static boolean allowed(URL url) {
        String host = url.getHost();
        return url.getProtocol().equals("https") && url.getUserInfo()==null
            && (url.getPort()==-1 || url.getPort()==443)
            && (host.equals("github.com") || host.equals("release-assets.githubusercontent.com")
                || host.equals("objects.githubusercontent.com"));
    }

    static boolean upgrade(String packageName, String expectedPackage, String version,
                           String expectedVersion, long code, long installedCode,
                           byte[] signer, byte[] installedSigner) {
        return expectedPackage.equals(packageName) && expectedVersion.equals(version)
            && code > installedCode && signer != null && signer.length > 0
            && Arrays.equals(signer,installedSigner);
    }
}
