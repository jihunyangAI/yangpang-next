"use server";

import { requireMe } from "@/lib/auth";
import { bool, flashRedirect, str } from "@/lib/form-action";
import { deleteNotification, markAllRead, setNotificationPreferences } from "@/lib/notifications";

export async function readAllAction(f: FormData) {
  const me = await requireMe();
  const tab = str(f, "tab");
  await flashRedirect(() => markAllRead(me.id), (n) => `${n}개를 읽음으로 표시했어요`, "/my/notifications" + (tab === "" || tab === "all" ? "" : `?tab=${encodeURIComponent(tab)}`));
}

export async function deleteNotificationAction(id: number) {
  const me = await requireMe();
  await flashRedirect(() => deleteNotification(me.id, id), null, "/my/notifications");
}

export async function notificationSettingsAction(f: FormData) {
  const me = await requireMe();
  await flashRedirect(() => setNotificationPreferences(me.id, bool(f, "delivery"), bool(f, "wish"), bool(f, "email")), "알림 설정을 저장했어요", "/my/notifications");
}
