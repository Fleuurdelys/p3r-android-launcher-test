package dev.mainmenu.reload;

/** Lets the launcher see which media is playing. */
public class MediaListener extends android.service.notification.NotificationListenerService {
    static volatile MediaListener active;
    @Override public void onListenerConnected() { active = this; }
    @Override public void onListenerDisconnected() { active = null; }
}
