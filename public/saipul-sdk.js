/**
 * SaipulAI Web SDK  v8.0.0
 * Universal Client-Side Integration for SaipulAI
 *
 * Bebas kredensial sensitif. Siap pakai untuk integrasi web pihak ketiga.
 */
(function (global) {
  'use strict';

  class SaipulAI {
    /**
     * @param {Object} options
     * @param {string} [options.endpoint] - URL endpoint SaipulAI API (default: '/api/saipul')
     * @param {string} [options.style] - Gaya respon: 'friendly' | 'formal' | 'concise'
     * @param {number} [options.timeout] - Timeout request dalam milidetik (default: 8000)
     * @param {string} [options.language] - 'id' | 'en' | 'auto' (default: 'auto')
     * @param {string} [options.model] - 'expert' | 'enhanced' | 'fast' | 'creative'
     * @param {Array} [options.history] - Riwayat percakapan awal [{role, content}]
     * @param {string} [options.sessionId] - ID sesi server-side (maks 128 karakter)
     * @param {Function} [options.onToken] - Callback token streaming default
     * @param {Function} [options.onDone] - Callback selesai streaming default
     * @param {Function} [options.onError] - Callback galat streaming default
     */
    constructor(options = {}) {
      this.endpoint = options.endpoint || (typeof window !== 'undefined' && window.location ? `${window.location.origin}/api/saipul` : '/api/saipul');
      this.defaultStyle = options.style || 'friendly';
      this.timeout = options.timeout || 8000;
      this.language = options.language || null;
      this.model = options.model || null;
      this.history = Array.isArray(options.history) ? options.history : null;
      this.sessionId = options.sessionId || null;
      this.onToken = typeof options.onToken === 'function' ? options.onToken : null;
      this.onDone = typeof options.onDone === 'function' ? options.onDone : null;
      this.onError = typeof options.onError === 'function' ? options.onError : null;
      this.version = '8.0.0';
    }

    _buildPayload(message, overrideOptions = {}) {
      const payload = {
        message: message.trim(),
        style: overrideOptions.style || this.defaultStyle
      };
      const language = overrideOptions.language || this.language;
      if (language) payload.language = language;
      const model = overrideOptions.model || this.model;
      if (model) payload.model = model;
      const sessionId = overrideOptions.sessionId || this.sessionId;
      if (sessionId) payload.sessionId = sessionId;
      const history = overrideOptions.history || this.history;
      if (Array.isArray(history) && history.length) payload.history = history;
      if (overrideOptions.stream) payload.stream = true;
      return payload;
    }

    _captureSessionId(data) {
      if (data && typeof data.sessionId === 'string' && data.sessionId) {
        this.sessionId = data.sessionId;
      }
    }

    /**
     * Kirim pesan obrolan ke SaipulAI
     * @param {string} message
     * @param {Object} [overrideOptions]
     * @returns {Promise<{success: boolean, reply: string, intent?: string, language?: string, error?: string}>}
     */
    async chat(message, overrideOptions = {}) {
      if (!message || typeof message !== 'string' || !message.trim()) {
        throw new Error('[SaipulAI SDK] Pesan tidak boleh kosong.');
      }

      const payload = this._buildPayload(message, overrideOptions);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeout);

      try {
        const response = await fetch(this.endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify(payload),
          signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error || `HTTP Error ${response.status}: ${response.statusText}`);
        }

        const data = await response.json();
        this._captureSessionId(data);
        return data;
      } catch (err) {
        clearTimeout(timeoutId);
        if (err.name === 'AbortError') {
          throw new Error('[SaipulAI SDK] Permintaan melebihi batas waktu (timeout).');
        }
        throw err;
      }
    }

    /**
     * Chat dengan streaming SSE token-per-token.
     * @param {string} message
     * @param {Object} [callbacks]
     * @param {Function} [callbacks.onToken] - dipanggil dengan teks token setiap event `token`
     * @param {Function} [callbacks.onDone] - dipanggil sekali dengan teks lengkap saat `done`
     * @param {Function} [callbacks.onError] - dipanggil saat galat (streaming tetap fallback aman)
     * @returns {Promise<{success: boolean, reply: string, text: string}>}
     */
    async chatStream(message, callbacks = {}) {
      if (!message || typeof message !== 'string' || !message.trim()) {
        throw new Error('[SaipulAI SDK] Pesan tidak boleh kosong.');
      }
      const onToken = callbacks.onToken || this.onToken;
      const onDoneC = callbacks.onDone || this.onDone;
      const onError = callbacks.onError || this.onError;

      const payload = this._buildPayload(message, callbacks.overrides || {});
      payload.stream = true;

      let fullText = '';
      const handleEvent = (eventName, data) => {
        if (!data) return;
        this._captureSessionId(data);
        if (eventName === 'token') {
          const tokenText = typeof data.text === 'string' ? data.text : (typeof data.token === 'string' ? data.token : '');
          if (tokenText) {
            fullText += tokenText;
            if (typeof onToken === 'function') onToken(tokenText);
          }
        } else if (eventName === 'done') {
          if (typeof data.fullText === 'string') fullText = data.fullText;
          if (typeof onDoneC === 'function') onDoneC(fullText);
        }
      };

      try {
        const response = await fetch(this.endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'text/event-stream'
          },
          body: JSON.stringify(payload)
        });

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error || `HTTP Error ${response.status}: ${response.statusText}`);
        }

        if (!response.body || typeof response.body.getReader !== 'function') {
          // Fallback: endpoint/environment tanpa body streaming — parse teks SSE sekali jalan.
          const raw = await response.text();
          let currentEvent = 'message';
          raw.split('\n').forEach(line => {
            const trimmed = line.trim();
            if (trimmed.startsWith('event:')) currentEvent = trimmed.slice(6).trim();
            else if (trimmed.startsWith('data:')) {
              try { handleEvent(currentEvent, JSON.parse(trimmed.slice(5).trim())); } catch { /* abaikan baris non-JSON */ }
            }
          });
          if (!fullText && typeof onDoneC === 'function') onDoneC(fullText);
          return { success: true, reply: fullText, text: fullText };
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let currentEvent = 'message';

        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop();
          for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.startsWith('event:')) {
              currentEvent = trimmed.slice(6).trim();
            } else if (trimmed.startsWith('data:')) {
              try { handleEvent(currentEvent, JSON.parse(trimmed.slice(5).trim())); } catch { /* abaikan baris non-JSON */ }
              currentEvent = 'message';
            }
          }
        }
        buffer += decoder.decode();
        if (buffer.trim()) {
          // Baris terakhir tanpa newline penutup
          const trimmed = buffer.trim();
          if (trimmed.startsWith('data:')) {
            try { handleEvent(currentEvent, JSON.parse(trimmed.slice(5).trim())); } catch { /* abaikan */ }
          }
        }
        return { success: true, reply: fullText, text: fullText };
      } catch (err) {
        if (typeof onError === 'function') onError(err);
        throw err;
      }
    }

    /**
     * Kirim feedback atas sebuah jawaban.
     * @param {'up'|'down'} rating
     * @param {string} [reply] - teks jawaban yang dinilai
     */
    async feedback(rating, reply) {
      if (rating !== 'up' && rating !== 'down') {
        throw new Error('[SaipulAI SDK] rating harus bernilai \'up\' atau \'down\'.');
      }
      const response = await fetch(this.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ action: 'feedback', rating, reply: typeof reply === 'string' ? reply : undefined })
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP Error ${response.status}: ${response.statusText}`);
      }
      return response.json();
    }

    /**
     * Hitung ekspresi matematika cepat (mendukung frasa alami maupun simbolik)
     * @param {string} expression Contoh: "15 * (4 + 6)" atau "akar kuadrat dari 144"
     */
    async calculate(expression) {
      return this.chat(`hitung ${expression}`);
    }

    /**
     * Status cek konektivitas endpoint
     */
    async ping() {
      try {
        const res = await fetch(this.endpoint, { method: 'GET' });
        return await res.json();
      } catch (err) {
        return { status: 'offline', error: err.message };
      }
    }

    /**
     * Pasang widget chat minimal (bubble + panel + input + send) ke kontainer.
     * Terhubung ke chatStream(), dengan fallback otomatis ke chat() bila streaming gagal.
     * @param {string|HTMLElement} containerOrSelector
     * @param {Object} [widgetOptions]
     * @param {string} [widgetOptions.title]
     * @returns {{open: Function, close: Function, send: Function, destroy: Function}}
     */
    mountWidget(containerOrSelector, widgetOptions = {}) {
      if (typeof document === 'undefined') {
        throw new Error('[SaipulAI SDK] mountWidget membutuhkan DOM (browser).');
      }
      let container = null;
      if (typeof containerOrSelector === 'string') {
        container = document.querySelector(containerOrSelector);
      } else if (containerOrSelector && typeof containerOrSelector === 'object') {
        container = containerOrSelector;
      }
      if (!container) {
        container = document.createElement('div');
        document.body.appendChild(container);
      }
      const title = widgetOptions.title || 'SaipulAI';
      const sdk = this;

      const root = document.createElement('div');
      root.setAttribute('style', 'position:fixed;right:16px;bottom:16px;z-index:99999;font-family:system-ui,sans-serif;');

      const panel = document.createElement('div');
      panel.setAttribute('style', 'display:none;width:320px;max-width:90vw;height:420px;max-height:70vh;background:#fff;border:1px solid #ddd;border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,.18);flex-direction:column;overflow:hidden;margin-bottom:10px;');

      const header = document.createElement('div');
      header.textContent = title;
      header.setAttribute('style', 'padding:10px 14px;background:#4f46e5;color:#fff;font-weight:600;');

      const messages = document.createElement('div');
      messages.setAttribute('style', 'flex:1;overflow-y:auto;padding:12px;background:#f8fafc;');

      const inputRow = document.createElement('div');
      inputRow.setAttribute('style', 'display:flex;gap:8px;padding:10px;border-top:1px solid #e5e7eb;background:#fff;');

      const input = document.createElement('input');
      input.type = 'text';
      input.placeholder = 'Tulis pesan...';
      input.setAttribute('style', 'flex:1;padding:8px 10px;border:1px solid #d1d5db;border-radius:8px;');

      const sendBtn = document.createElement('button');
      sendBtn.textContent = 'Kirim';
      sendBtn.type = 'button';
      sendBtn.setAttribute('style', 'padding:8px 14px;background:#4f46e5;color:#fff;border:none;border-radius:8px;cursor:pointer;');

      const bubble = document.createElement('button');
      bubble.type = 'button';
      bubble.textContent = title;
      bubble.setAttribute('style', 'padding:10px 16px;background:#4f46e5;color:#fff;border:none;border-radius:999px;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.2);float:right;');

      inputRow.appendChild(input);
      inputRow.appendChild(sendBtn);
      panel.appendChild(header);
      panel.appendChild(messages);
      panel.appendChild(inputRow);
      root.appendChild(panel);
      root.appendChild(bubble);
      container.appendChild(root);

      let lastReplyText = '';
      const appendBubble = (text, role) => {
        const el = document.createElement('div');
        el.textContent = text;
        el.setAttribute('style', role === 'user'
          ? 'margin:0 0 8px auto;max-width:85%;padding:8px 12px;border-radius:12px;background:#dbeafe;white-space:pre-wrap;word-break:break-word;'
          : 'margin:0 auto 8px 0;max-width:85%;padding:8px 12px;border-radius:12px;background:#fff;border:1px solid #e5e7eb;white-space:pre-wrap;word-break:break-word;');
        messages.appendChild(el);
        messages.scrollTop = messages.scrollHeight;
        return el;
      };

      const open = () => { panel.style.display = 'flex'; bubble.style.display = 'none'; input.focus(); };
      const close = () => { panel.style.display = 'none'; bubble.style.display = 'block'; };
      const destroy = () => { root.remove(); };

      const send = async (text) => {
        const value = typeof text === 'string' ? text : input.value;
        if (!value || !value.trim()) return null;
        appendBubble(value.trim(), 'user');
        input.value = '';
        const botEl = appendBubble('', 'bot');
        let streamed = '';
        try {
          const result = await sdk.chatStream(value.trim(), {
            onToken: (tokenText) => { streamed += tokenText; botEl.textContent = streamed; messages.scrollTop = messages.scrollHeight; }
          });
          lastReplyText = result.reply || streamed;
        } catch (streamErr) {
          try {
            const result = await sdk.chat(value.trim());
            lastReplyText = result.reply || '';
            botEl.textContent = lastReplyText;
          } catch (chatErr) {
            botEl.textContent = `Maaf, terjadi kesalahan: ${chatErr.message}`;
          }
        }
        return lastReplyText;
      };

      bubble.addEventListener('click', open);
      header.addEventListener('click', close);
      sendBtn.addEventListener('click', () => { send(); });
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') { event.preventDefault(); send(); }
      });

      return { open, close, send, destroy };
    }

    /**
     * Versi SDK
     */
    static getVersion() {
      return '8.0.0';
    }
  }

  // Export ke environment browser atau CommonJS/ESM
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SaipulAI;
  } else if (typeof define === 'function' && define.amd) {
    define([], function () { return SaipulAI; });
  } else {
    global.SaipulAI = SaipulAI;
  }
})(typeof window !== 'undefined' ? window : globalThis);
