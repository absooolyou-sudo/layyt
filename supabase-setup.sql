-- ============================================
-- إعداد قاعدة بيانات Supabase لتطبيق يا لييت
-- مع دعم الإشعارات الدفعية (Push Notifications)
-- ============================================

-- تفعيل الوقت الفعلي
alter publication supabase_realtime add table messages;

-- جدول الرسائل
create table if not exists messages (
    id text primary key,
    type text default 'text',
    text text,
    senderId text not null,
    senderName text not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    replyTo text,
    replyToText text,
    replyToName text,
    editedId text,
    edited boolean default false,
    color text default '#000000',
    imageUrl text,
    videoUrl text,
    audioUrl text,
    duration text
);

-- ============================================
-- جدول اشتراكات الإشعارات الدفعية (Push Subscriptions)
-- هذا الجدول يخزن معلومات كل مستخدم فعل الإشعارات
-- حتى نتمكن من إرسال إشعارات له حتى عندما يكون الموقع مغلقاً
-- ============================================
create table if not exists push_subscriptions (
    id text primary key,
    user_id text not null,
    user_name text not null,
    endpoint text not null unique,
    p256dh text not null,
    auth text not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- فهارس للتحسين
create index if not exists idx_messages_created_at on messages(created_at asc);
create index if not exists idx_push_subscriptions_user_id on push_subscriptions(user_id);
create index if not exists idx_push_subscriptions_endpoint on push_subscriptions(endpoint);

-- سياسات الأمان (RLS)
alter table messages enable row level security;
alter table push_subscriptions enable row level security;

-- سياسات الرسائل
create policy "الجميع يمكنه قراءة الرسائل" on messages
    for select using (true);

create policy "الجميع يمكنه إرسال رسائل" on messages
    for insert with check (true);

create policy "المستخدمون يمكنهم تحديث رسائلهم" on messages
    for update using (true);

create policy "المستخدمون يمكنهم حذف رسائلهم" on messages
    for delete using (true);

-- سياسات اشتراكات الإشعارات
create policy "الجميع يمكنه قراءة الاشتراكات" on push_subscriptions
    for select using (true);

create policy "الجميع يمكنه إضافة اشتراكات" on push_subscriptions
    for insert with check (true);

create policy "المستخدمون يمكنهم حذف اشتراكاتهم" on push_subscriptions
    for delete using (true);

-- ============================================
-- ملاحظات مهمة للإشعارات الدفعية:
--
-- 1. عند النشر على Vercel، أضف متغيرات البيئة التالية:
--    - VAPID_PUBLIC_KEY: BG3RS4IIWzNkQMClMO0Px3BYZAtGa3Qtd-tj_czGaAJnNwB_mCghtw_7EVayNBYMfMe9qFjXDYXTb2Et-UZ86ew
--    - VAPID_PRIVATE_KEY: ovXuFYSYa_Mfixk16dPRSunwguyP2syd6MDO9TQG-yA
--
-- 2. تأكد من تفعيل Realtime للجدول messages
--
-- 3. الإشعارات الدفعية تعمل حتى عندما يكون الموقع مغلقاً،
--    طالما أن المستخدم فعل الإشعارات ومتصلاً بالإنترنت
--
-- 4. الدالة الخلفية api/send-push.js مسؤولة عن إرسال الإشعارات
--    باستخدام مكتبة web-push
-- ============================================
