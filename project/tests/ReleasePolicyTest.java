package io.github.egorka911.dutymotion.team;

import java.net.URL;

public class ReleasePolicyTest {
    private static void check(boolean ok) {
        if (!ok) throw new AssertionError();
    }
    public static void main(String[] args) throws Exception {
        String tag="team-v3.0.10", name="Duty-Team-3.0.10.apk";
        String url="https://github.com/Egorka911/Duty/releases/download/"+tag+"/"+name;
        String digest="sha256:"+"a".repeat(64);
        check(ReleasePolicy.newer(tag,"3.0.2"));
        check(ReleasePolicy.newer("team-v4.0.0","3.99.99"));
        for (String invalid:new String[]{"v4.0.0","team-v3.0.2","team-v2.9.9","team-v4.0.0-beta",
                "team-v4.0.00","team-v99999999999.0.1","team-v4.0.0/../x"})
            check(!ReleasePolicy.newer(invalid,"3.0.2"));
        check(ReleasePolicy.asset(tag,name,url,digest,100));
        check(!ReleasePolicy.asset(tag,name,url,"",100));
        check(!ReleasePolicy.asset(tag,name,url,digest,ReleasePolicy.MAX_BYTES+1));
        check(!ReleasePolicy.asset(tag,name,url.replace("Duty/","Other/"),digest,100));
        check(ReleasePolicy.allowed(new URL("https://release-assets.githubusercontent.com/path")));
        for (String bad:new String[]{"http://github.com","https://github.com.attacker.invalid",
                "https://github.com@attacker.invalid","https://user@github.com","https://github.com:9090"})
            check(!ReleasePolicy.allowed(new URL(bad)));
        byte[] sig={42};
        check(ReleasePolicy.upgrade("a","a","3","3",303,302,sig,sig));
        check(!ReleasePolicy.upgrade("b","a","3","3",303,302,sig,sig));
        check(!ReleasePolicy.upgrade("a","a","2","3",303,302,sig,sig));
        check(!ReleasePolicy.upgrade("a","a","3","3",302,302,sig,sig));
        check(!ReleasePolicy.upgrade("a","a","3","3",303,302,sig,new byte[]{0}));
        System.out.println("Team release selection, origin, digest format, package, signer and downgrade checks OK");
    }
}
