package io.github.egorka911.dutymotion.preview;

import android.app.PendingIntent;
import android.appwidget.*;
import android.content.*;
import android.widget.RemoteViews;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

public final class DayWidget extends AppWidgetProvider {
    static void refresh(Context ctx) {
        AppWidgetManager manager = AppWidgetManager.getInstance(ctx);
        new DayWidget().onUpdate(ctx, manager, manager.getAppWidgetIds(new ComponentName(ctx,DayWidget.class)));
    }
    private int id(Context ctx, String name) {
        return ctx.getResources().getIdentifier(name, "id", ctx.getPackageName());
    }
    @Override public void onUpdate(Context ctx, AppWidgetManager manager, int[] ids) {
        SharedPreferences prefs = ctx.getSharedPreferences("duty",0);
        LocalDate today = LocalDate.now();
        String shift = "", lessons = "Открыть расписание", tasks = "";
        if (!prefs.getBoolean("lock",false)) {
            for (String line : prefs.getString("week","").split("\n")) {
                String[] parts = line.split("\\|",-1);
                if (parts.length != 4 || !parts[0].equals(today.toString())) continue;
                shift = parts[1].isEmpty() ? "Нет назначений" : parts[1];
                lessons = parts[2].isEmpty() ? "Занятий нет" : parts[2].replace("   /   ","\n");
                tasks = "Поручений на сегодня · " + parts[3];
            }
        }
        String pkg = ctx.getPackageName();
        RemoteViews view = new RemoteViews(pkg,ctx.getResources().getIdentifier("day_widget","layout",pkg));
        String date = today.format(DateTimeFormatter.ofPattern("EEE, d MMMM",new Locale("ru")));
        view.setTextViewText(id(ctx,"day_text"),"Duty   ·   "+date);
        view.setTextViewText(id(ctx,"day_shift"),shift);
        view.setTextViewText(id(ctx,"day_classes"),lessons);
        view.setTextViewText(id(ctx,"day_tasks"),tasks);
        view.setOnClickPendingIntent(id(ctx,"day_widget"),PendingIntent.getActivity(ctx,0,
            new Intent(ctx,MainActivity.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT));
        manager.updateAppWidget(ids,view);
    }
}
