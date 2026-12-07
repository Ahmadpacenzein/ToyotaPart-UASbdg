import React, { useEffect, useRef, useState } from 'react';
import { SAMPLE_PROMPTS, type ChatMessage } from '../data/knowledgeGraph';

interface AttachmentFile {
  name: string;
  mimeType: string;
  base64Data: string;
}

interface ChatPanelProps {
  messages: ChatMessage[];
  isLoading: boolean;
  onSendMessage: (question: string, attachment?: AttachmentFile) => void;
  onResetChat: () => void;
  onFocusNode: (nodeId: string, cypher?: string) => void;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  messages,
  isLoading,
  onSendMessage,
  onResetChat,
  onFocusNode,
}) => {
  const [inputValue, setInputValue] = useState('');
  const [attachment, setAttachment] = useState<AttachmentFile | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if ((!trimmed && !attachment) || isLoading) return;
    const questionText =
      trimmed || `Analisis lampiran suku cadang (${attachment?.name ?? 'dokumen'})`;
    onSendMessage(questionText, attachment ?? undefined);
    setInputValue('');
    setAttachment(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 4 * 1024 * 1024) {
      setVoiceNotice('Ukuran file maksimal 4 MB.');
      window.setTimeout(() => setVoiceNotice(null), 3000);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64Data = result.includes(',') ? result.split(',')[1] : result;
      setAttachment({
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64Data,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleVoiceToggle = () => {
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceNotice('Input suara tidak didukung oleh browser ini.');
      window.setTimeout(() => setVoiceNotice(null), 3000);
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = 'id-ID';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setInputValue((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => {
      setIsListening(false);
      setVoiceNotice('Gagal menangkap audio mikrofon.');
      window.setTimeout(() => setVoiceNotice(null), 3000);
    };
    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  return (
    <section
      aria-label="Asisten Tanya Jawab Sparepart dan Kompatibilitas"
      className="flex flex-col h-full border-l border-gray-200 dark:border-dark-outline-variant bg-white dark:bg-dark-background min-w-0 min-h-0 overflow-hidden"
    >
      {/* Chat Header */}
      <div className="px-4 py-3 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="material-symbols-outlined text-[18px] text-light-secondary dark:text-dark-secondary shrink-0"
            aria-hidden="true"
          >
            smart_toy
          </span>
          <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
            Asisten Tanya Jawab Sparepart &amp; Kompatibilitas
          </h2>
        </div>
        <button
          id="btn-reset-chat"
          type="button"
          onClick={onResetChat}
          className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            restart_alt
          </span>
          <span className="font-label text-label-md">Reset Chat</span>
        </button>
      </div>

      {/* Scrollable Chat Conversation Area */}
      <div ref={scrollRef} id="chat-messages" className="flex-1 overflow-y-auto chat-scroll p-4 space-y-4">
        {/* Welcoming Hero State */}
        <div
          id="chat-hero"
          className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-4 flex flex-col gap-3"
        >
          <div className="flex items-start gap-3">
            <div
              className="w-10 h-10 rounded-md bg-light-primary-container dark:bg-dark-primary-container flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <span className="material-symbols-outlined text-[22px] text-light-primary dark:text-dark-primary">
                settings_suggest
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface flex items-center gap-1.5">
                <span>Selamat Datang</span>
                <span
                  className="material-symbols-outlined text-[20px] text-light-primary dark:text-dark-primary"
                  aria-hidden="true"
                >
                  waving_hand
                </span>
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                Tanyakan kompatibilitas suku cadang, rantai pemasok, atau bengkel rekanan
                Astra/Toyota.
              </p>
            </div>
          </div>

          {/* Interactive Clickable Sample Prompt Chips */}
          <div className="flex flex-wrap gap-2">
            {SAMPLE_PROMPTS.map((item) => (
              <button
                key={item.prompt}
                type="button"
                disabled={isLoading}
                onClick={() => onSendMessage(item.prompt)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container transition-colors text-left disabled:opacity-60"
              >
                <span
                  className={`material-symbols-outlined text-[15px] shrink-0 ${
                    item.accent === 'secondary'
                      ? 'text-light-secondary dark:text-dark-secondary'
                      : 'text-light-primary dark:text-dark-primary'
                  }`}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
                <span className="font-body text-body-sm">{item.prompt}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Chat Thread */}
        <div id="chat-thread" className="space-y-4">
          {messages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-md bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container px-4 py-3 shadow-sm space-y-1">
                    {msg.attachmentName && (
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/15 text-xs font-mono">
                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                          attach_file
                        </span>
                        <span>{msg.attachmentName}</span>
                      </div>
                    )}
                    <p className="font-body text-body-md">{msg.content}</p>
                  </div>
                </div>
              );
            }

            if (msg.role === 'error') {
              return (
                <article
                  key={msg.id}
                  className="rounded-md border border-light-error/40 dark:border-dark-error/40 bg-light-secondary-container dark:bg-dark-secondary-container/40 p-4 space-y-2"
                >
                  <div className="flex items-center gap-2 text-light-on-secondary-container dark:text-dark-on-secondary-container">
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      error_outline
                    </span>
                    <span className="font-title text-title-sm">Permintaan GraphRAG Gagal</span>
                  </div>
                  <p className="font-body text-body-sm text-light-on-secondary-container dark:text-dark-on-secondary-container">
                    {msg.content}
                  </p>
                </article>
              );
            }

            return (
              <article
                key={msg.id}
                className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-4 space-y-3"
              >
                <header className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="material-symbols-outlined text-[18px] text-light-secondary dark:text-dark-secondary"
                      aria-hidden="true"
                    >
                      hub
                    </span>
                    <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                      AstraParts GraphRAG
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {msg.focusNodeId && (
                      <button
                        type="button"
                        onClick={() => onFocusNode(msg.focusNodeId!, msg.cypher)}
                        className="font-mono text-mono-sm text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap"
                        title="Sorot node terkait di graf"
                      >
                        Fokus Graf
                      </button>
                    )}
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {msg.hopLabel || 'GDS Verified'}
                    </span>
                  </div>
                </header>

                <div className="space-y-2 text-light-on-surface dark:text-dark-on-surface">
                  <p className="font-body text-body-md text-pretty whitespace-pre-line">
                    {msg.content}
                  </p>

                  {msg.bullets && msg.bullets.length > 0 && (
                    <ul className="space-y-2 pl-5 list-disc marker:text-light-primary dark:marker:text-dark-primary">
                      {msg.bullets.map((b, idx) => (
                        <li key={idx} className="font-body text-body-sm">
                          <strong>{b.lead}</strong> {b.text}
                          {b.partCode && (
                            <>
                              {' '}
                              <span className="font-mono text-mono-sm px-1.5 py-0.5 rounded-sm bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">
                                {b.partCode}
                              </span>
                            </>
                          )}
                          {b.price && (
                            <>
                              {' — Estimasi '}
                              <span className="font-mono text-mono-sm tabular-nums font-semibold">
                                {b.price}
                              </span>
                            </>
                          )}
                          {b.note && (
                            <>
                              {' '}
                              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                {b.note}
                              </span>
                            </>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </article>
            );
          })}

          {isLoading && (
            <article className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-4 space-y-3 animate-pulse">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="material-symbols-outlined text-[18px] text-light-primary dark:text-dark-primary"
                    aria-hidden="true"
                  >
                    hub
                  </span>
                  <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    Menelusuri Subgraf Neo4j &amp; GDS...
                  </span>
                </div>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  GraphRAG
                </span>
              </div>
              <div className="space-y-2">
                <div className="h-3.5 rounded bg-light-surface-container dark:bg-dark-surface-container w-5/6" />
                <div className="h-3.5 rounded bg-light-surface-container dark:bg-dark-surface-container w-4/6" />
              </div>
            </article>
          )}
        </div>
      </div>

      {/* Fixed Bottom Chat Input Bar */}
      <div className="p-4 border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface shrink-0 space-y-2">
        {(attachment || voiceNotice) && (
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-xs">
            {attachment ? (
              <div className="flex items-center gap-1.5 text-light-on-surface dark:text-dark-on-surface truncate">
                <span
                  className="material-symbols-outlined text-[15px] text-light-primary dark:text-dark-primary"
                  aria-hidden="true"
                >
                  description
                </span>
                <span className="font-mono truncate">{attachment.name}</span>
              </div>
            ) : (
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {voiceNotice}
              </span>
            )}
            {attachment && (
              <button
                type="button"
                onClick={() => setAttachment(null)}
                aria-label="Hapus lampiran"
                className="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  close
                </span>
              </button>
            )}
          </div>
        )}

        <form
          id="chat-form"
          onSubmit={handleSubmit}
          className="flex items-center gap-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-3 py-1 focus-within:border-light-primary dark:focus-within:border-dark-primary focus-within:ring-2 focus-within:ring-light-primary-container dark:focus-within:ring-dark-primary-container transition-colors"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.txt,.csv,.json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Lampirkan dokumen atau foto part"
            title="Lampirkan foto part atau dokumen"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              attach_file
            </span>
          </button>
          <button
            type="button"
            onClick={handleVoiceToggle}
            aria-label="Input suara"
            aria-pressed={isListening}
            title={isListening ? 'Hentikan rekaman suara' : 'Input suara'}
            className={`inline-flex items-center justify-center w-8 h-8 rounded-full transition-colors shrink-0 ${
              isListening
                ? 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-secondary dark:text-dark-secondary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {isListening ? 'graphic_eq' : 'mic'}
            </span>
          </button>
          <input
            id="chat-input"
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Tanyakan tentang sparepart, model mobil, atau pemasok..."
            className="flex-1 bg-transparent border-none focus:outline-none focus:ring-0 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant py-1 min-w-0"
          />
          <button
            id="btn-send-chat"
            type="submit"
            disabled={isLoading || (!inputValue.trim() && !attachment)}
            aria-label="Kirim pertanyaan"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              send
            </span>
          </button>
        </form>
      </div>
    </section>
  );
};
