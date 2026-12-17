require("dotenv").config();

const axios = require("axios");

// Telegram hard limit is 4096 characters; stay under it.
const MAX_LEN = 4000;

// Split on blank lines so a stream's block is never cut in half.
function splitMessage(text, max = MAX_LEN) {
  const chunks = [];
  let current = "";

  for (const block of text.split("\n\n")) {
    const safeBlock = block.length > max ? block.slice(0, max) : block;

    if (current && current.length + 2 + safeBlock.length > max) {
      chunks.push(current);
      current = safeBlock;
    } else {
      current = current ? `${current}\n\n${safeBlock}` : safeBlock;
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

async function sendTelegram(text, options = {}) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    console.error(
      "Telegram error: TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID missing",
    );
    return false;
  }

  let allSent = true;

  const chunks = splitMessage(text);
  for (const [index, chunk] of chunks.entries()) {
    try {
      const payload = {
        chat_id: chatId,
        text: chunk,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      };
      if (options.replyMarkup && index === chunks.length - 1) {
        payload.reply_markup = options.replyMarkup;
      }
      await axios.post(
        `https://api.telegram.org/bot${token}/sendMessage`,
        payload,
        { timeout: 10000 },
      );
    } catch (error) {
      allSent = false;

      const data = error.response?.data;
      const retryAfter = data?.parameters?.retry_after;

      // Log only the description, never the request URL (it contains the token).
      console.error(
        "Telegram error:",
        data?.description || error.message,
        retryAfter ? `(retry after ${retryAfter}s)` : "",
      );
    }
  }

  if (allSent) console.log("Telegram sent");
  return allSent;
}

async function answerCallbackQuery(callbackQueryId, text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.error("Telegram error: TELEGRAM_BOT_TOKEN missing");
    return false;
  }

  try {
    await axios.post(
      `https://api.telegram.org/bot${token}/answerCallbackQuery`,
      { callback_query_id: callbackQueryId, text },
      { timeout: 10000 },
    );
    return true;
  } catch (error) {
    console.error(
      "Telegram callback error:",
      error.response?.data?.description || error.message,
    );
    return false;
  }
}

async function removeInlineKeyboard(chatId, messageId) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.error("Telegram error: TELEGRAM_BOT_TOKEN missing");
    return false;
  }

  try {
    await axios.post(
      `https://api.telegram.org/bot${token}/editMessageReplyMarkup`,
      { chat_id: chatId, message_id: messageId, reply_markup: { inline_keyboard: [] } },
      { timeout: 10000 },
    );
    return true;
  } catch (error) {
    console.error(
      "Telegram keyboard update error:",
      error.response?.data?.description || error.message,
    );
    return false;
  }
}

module.exports = {
  sendTelegram,
  splitMessage,
  answerCallbackQuery,
  removeInlineKeyboard,
};
