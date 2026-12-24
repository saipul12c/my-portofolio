declare class SaipulAI {
  constructor(options?: SaipulAI.Options);

  endpoint: string;
  defaultStyle: string;
  timeout: number;
  language: string | null;
  model: string | null;
  history: SaipulAI.HistoryItem[] | null;
  sessionId: string | null;
  onToken: SaipulAI.TokenCallback | null;
  onDone: SaipulAI.DoneCallback | null;
  onError: SaipulAI.ErrorCallback | null;
  version: string;

  chat(message: string, overrideOptions?: SaipulAI.ChatOverrides): Promise<SaipulAI.ChatResponse>;
  chatStream(message: string, callbacks?: SaipulAI.StreamCallbacks): Promise<SaipulAI.StreamResult>;
  feedback(rating: "up" | "down", reply?: string): Promise<SaipulAI.FeedbackResponse>;
  calculate(expression: string): Promise<SaipulAI.ChatResponse>;
  ping(): Promise<SaipulAI.PingResponse>;
  mountWidget(
    containerOrSelector: string | HTMLElement,
    widgetOptions?: SaipulAI.WidgetOptions
  ): SaipulAI.WidgetHandle;

  static getVersion(): string;
}

declare namespace SaipulAI {
  type TokenCallback = (token: string) => void;
  type DoneCallback = (fullText: string) => void;
  type ErrorCallback = (error: Error) => void;

  interface HistoryItem {
    role: string;
    content: string;
    [key: string]: unknown;
  }

  interface Options {
    endpoint?: string;
    style?: string;
    timeout?: number;
    language?: string;
    model?: string;
    history?: HistoryItem[];
    sessionId?: string;
    onToken?: TokenCallback;
    onDone?: DoneCallback;
    onError?: ErrorCallback;
  }

  interface ChatOverrides {
    style?: string;
    language?: string;
    model?: string;
    sessionId?: string;
    history?: HistoryItem[];
    stream?: boolean;
  }

  interface ChatResponse {
    success: boolean;
    version?: string;
    requestId?: string | null;
    sessionId?: string;
    model?: string;
    query?: string;
    reply: string;
    intent?: string;
    source?: unknown;
    confidence?: number | null;
    sentiment?: string;
    sentimentDetail?: unknown;
    emotion?: string;
    math?: unknown;
    language?: string;
    timestamp?: string;
    error?: string;
    code?: string;
    [key: string]: unknown;
  }

  interface StreamCallbacks {
    onToken?: TokenCallback;
    onDone?: DoneCallback;
    onError?: ErrorCallback;
    overrides?: ChatOverrides;
  }

  interface StreamResult {
    success: boolean;
    reply: string;
    text: string;
  }

  interface FeedbackResponse {
    success: boolean;
    stored: boolean;
    storage: string;
    requestId?: string | null;
    [key: string]: unknown;
  }

  interface PingResponse {
    status: string;
    [key: string]: unknown;
  }

  interface WidgetOptions {
    title?: string;
  }

  interface WidgetHandle {
    open(): void;
    close(): void;
    send(text?: string): Promise<string | null>;
    destroy(): void;
  }
}

export = SaipulAI;
