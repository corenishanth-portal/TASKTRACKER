// Supabase Edge Function: send-push-notification
// Delivers Expo Push Notifications server-side using SUPABASE_SERVICE_ROLE_KEY
// and logs every attempt in public.notification_delivery_logs.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

interface PushPayload {
  notificationId?: string;
  recipientUserId: string;
  title: string;
  body: string;
  category?: string;
  data?: Record<string, unknown>;
}

const EXPO_PUSH_ENDPOINT = 'https://exp.host/--/api/v2/push/send';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      },
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const expoAccessToken = Deno.env.get('EXPO_ACCESS_TOKEN');

    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(
        JSON.stringify({ error: 'Missing Supabase server environment variables.' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const payload = (await req.json()) as PushPayload;
    if (!payload.recipientUserId || !payload.title) {
      return new Response(
        JSON.stringify({ error: 'recipientUserId and title are required.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // 1. Respect user's push notification preference
    const { data: prefs } = await supabase
      .from('notification_preferences')
      .select('push_notifications')
      .eq('user_id', payload.recipientUserId)
      .maybeSingle();

    if (prefs && prefs.push_notifications === false) {
      return new Response(
        JSON.stringify({ skipped: true, reason: 'User disabled push notifications.' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    // 2. Fetch active Expo push tokens for this recipient
    const { data: tokens, error: tokenErr } = await supabase
      .from('user_push_tokens')
      .select('id, expo_push_token')
      .eq('user_id', payload.recipientUserId)
      .eq('is_active', true);

    if (tokenErr) throw tokenErr;
    if (!tokens || tokens.length === 0) {
      return new Response(
        JSON.stringify({ sent: 0, reason: 'No active push tokens registered.' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    // 3. Send to Expo Push API with lock-screen & high-priority channel support
    const isUrgent =
      payload.category === 'end_alarm' ||
      payload.category === 'problem_reported' ||
      payload.category === 'work_assigned';
    const messages = tokens.map((t) => ({
      to: t.expo_push_token,
      sound: 'default',
      title: payload.title,
      body: payload.body,
      data: payload.data || {},
      priority: 'high',
      channelId: isUrgent ? 'tasktrack-urgent' : 'tasktrack-default',
      interruptionLevel: isUrgent ? 'time-sensitive' : 'active',
    }));

    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Accept-Encoding': 'gzip, deflate',
      'Content-Type': 'application/json',
    };
    if (expoAccessToken) {
      headers['Authorization'] = `Bearer ${expoAccessToken}`;
    }

    const expoRes = await fetch(EXPO_PUSH_ENDPOINT, {
      method: 'POST',
      headers,
      body: JSON.stringify(messages),
    });
    const expoJson = (await expoRes.json()) as {
      data?: Array<{
        status: 'ok' | 'error';
        id?: string;
        message?: string;
        details?: { error?: string };
      }>;
    };

    const tickets = expoJson.data || [];

    // 4. Record delivery logs & deactivate invalid tokens
    for (let i = 0; i < tokens.length; i++) {
      const tokenRow = tokens[i];
      const ticket = tickets[i];
      const isNotRegistered =
        ticket?.details?.error === 'DeviceNotRegistered';

      if (isNotRegistered) {
        await supabase
          .from('user_push_tokens')
          .update({ is_active: false, updated_at: new Date().toISOString() })
          .eq('id', tokenRow.id);
      }

      await supabase.from('notification_delivery_logs').insert({
        notification_id: payload.notificationId || null,
        recipient_user_id: payload.recipientUserId,
        expo_push_token: tokenRow.expo_push_token,
        status: isNotRegistered
          ? 'device_not_registered'
          : ticket?.status === 'ok'
            ? 'sent'
            : 'failed',
        expo_ticket_id: ticket?.id || '',
        error_message: ticket?.message || '',
        attempts: 1,
      });
    }

    return new Response(
      JSON.stringify({ sent: tickets.filter((t) => t?.status === 'ok').length, tickets }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : String(err) }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
});
