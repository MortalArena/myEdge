import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const WEBHOOK_SECRET = process.env.TELEGRAM_WEBHOOK_SECRET || '';
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

async function sendMessage(chatId: number, text: string) {
  if (!BOT_TOKEN) return;
  try {
    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'Markdown' }),
    });
  } catch (e) { console.error('Telegram send error:', e); }
}

async function handleCommand(msg: any) {
  const chatId = msg.chat.id;
  const text = msg.text || '';
  const parts = text.split(' ');
  const cmd = parts[0].toLowerCase();

  try {
    switch (cmd) {
      case '/start':
        await sendMessage(chatId,
          `🤖 **Niche Trust Bot**\n\n` +
          `📊 /leaderboard — أقوى المتداولين\n` +
          `🔍 /trader <wallet> — تحليل متداول\n` +
          `📈 /market <query> — البحث عن أسواق\n` +
          `🔔 /alerts — إدارة التنبيهات\n` +
          `🤖 /agent — حالة الوكيل\n` +
          `⚡ /feed — آخر التحركات\n` +
          `💰 /opportunities — فرص الربح\n\n` +
          `🌐 ${APP_URL}`
        );
        break;

      case '/leaderboard': {
        const pms = parts.slice(1);
        const sortBy = pms[0] || 'masterPMI';
        const limit = Math.min(10, parseInt(pms[1] || '5'));
        const res = await fetch(`${APP_URL}/api/leaderboard/traders?limit=${limit}&sortBy=${sortBy}`);
        const data = await res.json();
        const entries = data.entries || [];
        if (!entries.length) { await sendMessage(chatId, 'مفيش بيانات حالياً'); break; }
        let msg = `📊 **Leaderboard** (${sortBy})\n\n`;
        entries.forEach((e: any, i: number) => {
          const t = e.trader;
          const v2 = e.v2 || {};
          msg += `${i + 1}. **${t.displayName || t.proxyWallet?.slice(0, 8) + '...'}**\n   🎯 PMI: ${(v2.masterPMI || 0).toFixed(1)} · 📊 ROI: ${(Number(t.roi) || 0).toFixed(1)}%\n   ⚡ Alpha: ${(v2.alphaScore || 0).toFixed(1)} · 🎲 Trades: ${t.totalTrades || 0}\n\n`;
        });
        await sendMessage(chatId, msg);
        break;
      }

      case '/trader': {
        const wallet = parts[1];
        if (!wallet) { await sendMessage(chatId, '⚠️ Usage: /trader <wallet_address>'); break; }
        const res = await fetch(`${APP_URL}/api/trader/${wallet}`);
        if (!res.ok) { await sendMessage(chatId, '❌ Trader not found'); break; }
        const data = await res.json();
        const t = data.trader;
        const v2 = t.v2Scores || {};
        await sendMessage(chatId,
          `📊 **${t.displayName || wallet.slice(0, 12) + '...'}**\n` +
          `💰 Volume: $${(Number(t.totalVolumeUsd) || 0).toLocaleString()}\n` +
          `📈 ROI: ${(Number(t.roi) || 0).toFixed(1)}% · Win: ${(Number(t.winRate) || 0).toFixed(0)}%\n` +
          `🎯 PMI: ${(v2.masterPMI || 0).toFixed(1)} · Alpha: ${(v2.alphaScore || 0).toFixed(1)}\n` +
          `🧠 Predictive: ${(v2.predictiveScore || 0).toFixed(1)} · Confidence: ${(v2.confidenceScore || 0).toFixed(1)}\n` +
          `🎲 Trades: ${t.totalTrades || 0} · Risk: ${t.riskLevel || 'N/A'}`
        );
        break;
      }

      case '/market': {
        const query = parts.slice(1).join(' ');
        if (!query) { await sendMessage(chatId, '⚠️ Usage: /market <query>'); break; }
        const res = await fetch(`${APP_URL}/api/markets/live?search=${encodeURIComponent(query)}&limit=5}`);
        const data = await res.json();
        const markets = data.markets || [];
        if (!markets.length) { await sendMessage(chatId, `مفيش نتائج لـ "${query}"`); break; }
        let msg = `🔍 **Search: ${query}**\n\n`;
        markets.forEach((m: any) => { msg += `📈 ${m.question?.slice(0, 70)}\n✅ YES: ${m.yes_price}% · Vol: $${m.volume_24h?.toLocaleString()}\n\n`; });
        await sendMessage(chatId, msg);
        break;
      }

      case '/opportunities': {
        const res = await fetch(`${APP_URL}/api/markets/live?limit=10&order=volume24hr`);
        const data = await res.json();
        const markets = (data.markets || []).slice(0, 5);
        if (!markets.length) { await sendMessage(chatId, 'مفيش فرص دلوقتي'); break; }
        let msg = `🎯 **Top Opportunities**\n\n`;
        markets.forEach((m: any) => { msg += `📈 ${m.question?.slice(0, 65)}\n✅ ${m.yes_price}% · Vol: $${m.volume_24h?.toLocaleString()} · 📈 24h: ${m.price_change_24h > 0 ? '+' : ''}${m.price_change_24h?.toFixed(1)}%\n\n`; });
        await sendMessage(chatId, msg);
        break;
      }

      case '/alerts': {
        await sendMessage(chatId, '🔔 **Alerts**\n\nاستخدم /setalert لإنشاء تنبيه.\nالأنواع: whale_move, pmi_threshold, alpha_spike, volume_surge');
        break;
      }

      case '/agent': {
        await sendMessage(chatId, '🤖 **Agent Status**\n\nاستخدم /agent_on لتفعيل\nاستخدم /agent_off لإيقاف');
        break;
      }

      case '/agent_on':
        await sendMessage(chatId, '✅ **Agent Enabled**');
        break;

      case '/agent_off':
        await sendMessage(chatId, '⏸ **Agent Disabled**');
        break;

      case '/feed': {
        const res = await fetch(`${APP_URL}/api/signals?limit=10`);
        const data = await res.json();
        const signals = data.signals || [];
        if (!signals.length) { await sendMessage(chatId, '⚡ **Smart Feed**\n\nمفيش تحركات جديدة.'); break; }
        let msg = `⚡ **Smart Feed**\n\n`;
        signals.slice(0, 5).forEach((s: any) => { msg += `${s.icon} ${s.title}\n${s.description?.slice(0, 80)}\n\n`; });
        await sendMessage(chatId, msg);
        break;
      }

      default:
        await sendMessage(chatId, 'أمر مش معروف. استخدم /start لعرض الأوامر المتاحة.');
    }
  } catch (e: any) {
    await sendMessage(chatId, `❌ Error: ${e.message?.slice(0, 200) || 'Unknown error'}`);
  }
}

export async function POST(req: NextRequest) {
  // Verify webhook secret
  const secret = req.headers.get('x-telegram-bot-api-secret-token');
  if (WEBHOOK_SECRET && secret !== WEBHOOK_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const msg = body.message;
    if (msg) {
      await handleCommand(msg);
    }
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error('Telegram webhook error:', e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

// For development: polling mode
export async function GET() {
  if (!BOT_TOKEN) {
    return NextResponse.json({ error: 'Telegram bot not configured' }, { status: 503 });
  }
  return NextResponse.json({ status: 'Bot is running', bot_token_configured: !!BOT_TOKEN });
}
  }

  try {
    return await telegramWebhookHandler(req);
  } catch (error) {
    console.error('Telegram webhook error:', error);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}
