package io.github.egorka911.dutymotion.preview;
import android.app.PendingIntent;
import android.appwidget.*;
import android.content.*;
import android.widget.RemoteViews;
import java.time.LocalDate;
public final class DayWidget extends AppWidgetProvider {
 static void refresh(Context ctx){
  AppWidgetManager manager=AppWidgetManager.getInstance(ctx);
  new DayWidget().onUpdate(ctx,manager,manager.getAppWidgetIds(new ComponentName(ctx,DayWidget.class)));
 }
 public void onUpdate(Context ctx,AppWidgetManager manager,int[] ids){
  SharedPreferences prefs=ctx.getSharedPreferences("duty",0);
  String today=LocalDate.now().toString(),text="Duty · Открыть расписание";
  if(!prefs.getBoolean("lock",false))
   for(String line:prefs.getString("week","").split("\n"))
    if(line.startsWith(today+"|"))text="Duty · "+today+"\n"+(line.length()>11?line.substring(11):"Нет записей");
  String pkg=ctx.getPackageName();
  RemoteViews view=new RemoteViews(pkg,ctx.getResources().getIdentifier("day_widget","layout",pkg));
  int label=ctx.getResources().getIdentifier("day_text","id",pkg);
  view.setTextViewText(label,text);
  view.setOnClickPendingIntent(label,PendingIntent.getActivity(ctx,0,new Intent(ctx,MainActivity.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT));
  for(int id:ids)manager.updateAppWidget(id,view);
 }
}
