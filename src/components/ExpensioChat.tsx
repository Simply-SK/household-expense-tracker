/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { FormEvent, useEffect, useRef, useState } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Menu, MessageSquare, Plus, Send, Sparkles, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Expense, Shop } from '../types.ts';

interface ExpensioChatProps {
  expenses: Expense[];
  shops: Shop[];
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface ChatHistory {
  id: string;
  title: string;
  messages: ChatMessage[];
  timestamp: string;
}

const CHAT_HISTORY_KEY = 'expensio_chat_histories_v1';
const LOCAL_GREETING = "Hi! I'm Expensio. Ask me anything about your expenses.";
const LOCAL_REPLY_TO_GREETING = 'Hi! How can I help with your expenses?';

const loadChatHistories = (): ChatHistory[] => {
  try {
    const storedHistories = localStorage.getItem(CHAT_HISTORY_KEY);
    if (!storedHistories) return [];
    const parsed: unknown = JSON.parse(storedHistories);
    if (!Array.isArray(parsed)) return [];

    return parsed.filter((history): history is ChatHistory =>
      typeof history?.id === 'string' &&
      typeof history?.title === 'string' &&
      typeof history?.timestamp === 'string' &&
      Array.isArray(history?.messages) &&
      history.messages.every((message: ChatMessage) =>
        (message.role === 'user' || message.role === 'assistant') &&
        typeof message.content === 'string'
      )
    );
  } catch (error) {
    console.error('Could not load Expensio chat history:', error);
    return [];
  }
};

const formatHistoryDate = (timestamp: string): string => {
  const date = new Date(timestamp);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const createCompactExpenseContext = (expenses: Expense[], shops: Shop[]) => {
  const total = expenses.reduce((sum, expense) => sum + (Number(expense.cost) || 0), 0);
  const categoryTotals = new Map<string, number>();
  const itemTotals = new Map<string, { name: string; unit: string; quantity: number; total: number }>();
  const shopTotals = new Map<string, number>();
  const shopNames = new Map(shops.map((shop) => [shop.id, shop.name]));

  expenses.forEach((expense) => {
    const cost = Number(expense.cost) || 0;
    const quantity = Number(expense.quantity) || 0;
    const category = expense.category || 'Custom';
    const unit = expense.unit || 'unit';
    const itemKey = `${expense.itemName.toLocaleLowerCase()}|${unit.toLocaleLowerCase()}`;
    const item = itemTotals.get(itemKey) || {
      name: expense.itemName,
      unit,
      quantity: 0,
      total: 0,
    };

    categoryTotals.set(category, (categoryTotals.get(category) || 0) + cost);
    item.quantity += quantity;
    item.total += cost;
    itemTotals.set(itemKey, item);

    const shopName = expense.shopId ? (shopNames.get(expense.shopId) || 'Unknown shop') : 'General / Unassigned';
    shopTotals.set(shopName, (shopTotals.get(shopName) || 0) + cost);
  });

  const formatMoney = (amount: number) => `₹${amount.toFixed(2)}`;
  const categorySummary = [...categoryTotals]
    .map(([category, amount]) => `${category}: ${formatMoney(amount)}`)
    .join('; ') || 'No spending';
  const itemSummary = [...itemTotals.values()]
    .map((item) => {
      const average = item.quantity > 0 ? item.total / item.quantity : 0;
      return `${JSON.stringify(item.name)}: ${item.quantity} ${item.unit}, total ${formatMoney(item.total)}, average ${formatMoney(average)}/${item.unit}`;
    })
    .join('; ') || 'No items';
  const shopSummary = [...shopTotals]
    .map(([shop, amount]) => `${JSON.stringify(shop)}: ${formatMoney(amount)}`)
    .join('; ') || 'No spending';

  return [
    `Exact monthly total: ${formatMoney(total)}`,
    `By category: ${categorySummary}`,
    `By item (quantity, total, average per unit): ${itemSummary}`,
    `By shop: ${shopSummary}`,
    `Shops: ${shops.map((shop) => JSON.stringify(shop.name)).join(', ') || 'None'}`,
  ].join('\n');
};

export const ExpensioChat: React.FC<ExpensioChatProps> = ({ expenses, shops }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [chatHistories, setChatHistories] = useState<ChatHistory[]>(loadChatHistories);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messageListRef = useRef<HTMLDivElement>(null);
  const messages = chatHistories.find((chat) => chat.id === activeChatId)?.messages || [];

  const handleNewChat = () => {
    setActiveChatId(null);
    setError(null);
    setInput('');
    setIsSidebarOpen(false);
  };

  const handleSelectChat = (chatId: string) => {
    setActiveChatId(chatId);
    setError(null);
    setIsSidebarOpen(false);
  };

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(chatHistories));
    } catch (storageError) {
      console.error('Could not save Expensio chat history:', storageError);
      setError('Could not save chat history on this device.');
    }
  }, [chatHistories]);

  useEffect(() => {
    messageListRef.current?.scrollTo({
      top: messageListRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, isSending]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const question = input.trim();
    if (!question || isSending) return;

    const userMessage: ChatMessage = { role: 'user', content: question };
    const conversationId = activeChatId || crypto.randomUUID();
    const existingChat = chatHistories.find((chat) => chat.id === conversationId);
    const conversation = [...(existingChat?.messages || []), userMessage];
    const now = new Date().toISOString();
    const updatedUserChat: ChatHistory = {
      id: conversationId,
      title: existingChat?.title || question.slice(0, 48),
      messages: conversation,
      timestamp: now,
    };
    setActiveChatId(conversationId);
    setChatHistories((histories) => [
      updatedUserChat,
      ...histories.filter((chat) => chat.id !== conversationId),
    ]);
    setInput('');
    setError(null);

    if (/^(hey|hello|hi)( expensio)?[.!?]*$/i.test(question)) {
      const assistantMessage: ChatMessage = {
        role: 'assistant',
        content: LOCAL_REPLY_TO_GREETING,
      };
      setChatHistories((histories) => [
        {
          ...updatedUserChat,
          messages: [...conversation, assistantMessage],
          timestamp: new Date().toISOString(),
        },
        ...histories.filter((chat) => chat.id !== conversationId),
      ]);
      return;
    }

    const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
    if (!apiKey) {
      setError('Expensio is unavailable because the Gemini API key is not configured.');
      return;
    }

    setIsSending(true);

    try {
      const compactData = createCompactExpenseContext(expenses, shops);
      const history = conversation
        .map((message) => `${message.role === 'user' ? 'User' : 'Expensio'}: ${message.content}`)
        .join('\n\n');
      const prompt = [
        `You are Expensio, a helpful financial assistant. Here is the user's current data:\n${compactData}\nAnswer the user's question concisely based ONLY on this data. If the user just says 'Hey' or 'Hello', simply greet them back and ask how you can help. Do NOT provide unsolicited summaries unless asked.`,
        'Use the exact total provided in this prompt. Do not try to add up the individual items yourself.',
        "For predictions such as 'what if I buy 5 more milks', estimate using the average per-unit cost shown in the data. Keep answers friendly and format amounts in Indian Rupees (₹).",
        history,
      ].join('\n\n');

      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: prompt,
      });
      const answer = response.text?.trim();
      if (!answer) {
        throw new Error('Gemini returned an empty response.');
      }

      const assistantMessage: ChatMessage = { role: 'assistant', content: answer };
      setChatHistories((histories) => histories.map((chat) =>
        chat.id === conversationId
          ? {
              ...chat,
              messages: [...chat.messages, assistantMessage],
              timestamp: new Date().toISOString(),
            }
          : chat
      ));
    } catch (requestError) {
      console.error('Expensio failed to answer:', requestError);
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Expensio could not answer right now. Please try again.'
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setIsOpen(true);
          setIsSidebarOpen(true);
        }}
        aria-label="Open Expensio assistant"
        className="fixed bottom-24 right-4 z-40 flex min-h-14 items-center gap-2 rounded-full bg-slate-900 px-4 text-sm font-bold text-white shadow-xl transition hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 md:bottom-6 md:right-6"
      >
        <Sparkles className="h-5 w-5 text-amber-300" aria-hidden="true" />
        <span>Expensio</span>
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 md:inset-auto md:bottom-24 md:right-6 md:w-[min(48rem,calc(100vw-3rem))]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && window.innerWidth >= 768) {
              setIsOpen(false);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="expensio-title"
            className="relative flex h-[100dvh] flex-col overflow-hidden bg-white shadow-2xl md:h-[min(38rem,calc(100dvh-8rem))] md:flex-row md:rounded-2xl md:border md:border-slate-200"
          >
            {isSidebarOpen && (
              <button
                type="button"
                aria-label="Close conversation sidebar"
                onClick={() => setIsSidebarOpen(false)}
                className="absolute inset-0 z-10 bg-slate-900/20 md:hidden"
              />
            )}
            <aside
              aria-label="Past conversations"
              className={`absolute inset-y-0 left-0 z-20 flex w-[min(18rem,85vw)] flex-col border-r border-slate-200 bg-white transition-transform md:relative md:z-0 md:w-64 md:shrink-0 md:translate-x-0 ${
                isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:hidden'
              }`}
            >
              <div className="flex h-[65px] shrink-0 items-center justify-between border-b border-slate-200 px-3">
                <h3 className="text-sm font-bold text-slate-900">Conversations</h3>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleNewChat}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    New Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsSidebarOpen(false)}
                    aria-label="Close conversation sidebar"
                    className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 md:hidden"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
                {chatHistories.length === 0 ? (
                  <p className="px-2 py-4 text-xs leading-relaxed text-slate-500">
                    Your conversations will appear here.
                  </p>
                ) : (
                  chatHistories.map((chat) => (
                    <button
                      key={chat.id}
                      type="button"
                      onClick={() => handleSelectChat(chat.id)}
                      className={`flex w-full items-start gap-2 rounded-xl px-2.5 py-2.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                        activeChatId === chat.id ? 'bg-slate-100' : 'hover:bg-slate-50'
                      }`}
                    >
                      <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-slate-800">
                          {formatHistoryDate(chat.timestamp)} - {chat.title}
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                          {chat.messages.at(-1)?.content || 'New conversation'}
                        </span>
                      </span>
                    </button>
                  ))
                )}
              </nav>
            </aside>

            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              <header className="flex shrink-0 items-center justify-between border-b border-slate-200 px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsSidebarOpen((open) => !open)}
                    aria-label={isSidebarOpen ? 'Close conversation sidebar' : 'Open conversation sidebar'}
                    aria-expanded={isSidebarOpen}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                  >
                    <Menu className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-amber-300">
                    <Sparkles className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 id="expensio-title" className="truncate text-sm font-bold text-slate-900">
                      Expensio
                    </h2>
                    <p className="text-[11px] text-slate-500">Your family spending assistant</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (isSidebarOpen && window.innerWidth < 768) {
                      setIsSidebarOpen(false);
                    } else {
                      setIsOpen(false);
                    }
                  }}
                  aria-label={isSidebarOpen && window.innerWidth < 768 ? 'Close conversation sidebar' : 'Close Expensio'}
                  className="relative z-20 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </header>

              <div
                ref={messageListRef}
                className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4"
                aria-live="polite"
              >
              {messages.length === 0 && (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <Sparkles className="mb-3 h-8 w-8 text-amber-500" aria-hidden="true" />
                  <p className="max-w-xs rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-3 text-left text-sm leading-relaxed text-slate-800 shadow-sm">
                    {LOCAL_GREETING}
                  </p>
                </div>
              )}

              {messages.map((message, index) => (
                <div
                  key={`${message.role}-${index}`}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                      message.role === 'user'
                        ? 'rounded-br-md bg-slate-900 text-white'
                        : 'rounded-bl-md border border-slate-200 bg-white text-slate-800'
                    }`}
                  >
                    {message.role === 'assistant' ? (
                      <div className="max-w-none break-words">
                        <ReactMarkdown
                          components={{
                            p: ({ children }) => <p className="my-1">{children}</p>,
                            ul: ({ children }) => <ul className="my-1 list-disc pl-5">{children}</ul>,
                            ol: ({ children }) => <ol className="my-1 list-decimal pl-5">{children}</ol>,
                            li: ({ children }) => <li className="my-0.5">{children}</li>,
                            strong: ({ children }) => (
                              <strong className="font-bold text-slate-950">{children}</strong>
                            ),
                          }}
                        >
                          {message.content}
                        </ReactMarkdown>
                      </div>
                    ) : (
                      message.content
                    )}
                  </div>
                </div>
              ))}

              {isSending && (
                <div className="flex justify-start">
                  <div className="rounded-2xl rounded-bl-md border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-500">
                    Expensio is thinking…
                  </div>
                </div>
              )}

              {error && (
                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                  {error}
                </p>
              )}
              </div>

              <form onSubmit={handleSubmit} className="flex shrink-0 items-end gap-2 border-t border-slate-200 bg-white p-3">
              <label htmlFor="expensio-message" className="sr-only">
                Message Expensio
              </label>
              <textarea
                id="expensio-message"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder="Ask about your expenses…"
                rows={1}
                maxLength={1000}
                disabled={isSending}
                className="max-h-28 min-h-11 flex-1 resize-y rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:bg-slate-100"
              />
              <button
                type="submit"
                disabled={isSending || !input.trim()}
                aria-label="Send message"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white transition hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
              </form>
            </div>
          </section>
        </div>
      )}
    </>
  );
};
