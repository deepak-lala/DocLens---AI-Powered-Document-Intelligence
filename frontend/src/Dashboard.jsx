import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  fetchDocuments,
  fetchChatHistory,
  uploadDocument,
  deleteDocument,
  askQuestion,
} from "./apiClient";
import {
  DocLensLogo,
  DocLensMark,
  UploadCloudIcon,
  FileTextIcon,
  MessagePlusIcon,
  HistoryIcon,
  SendIcon,
  TrashIcon,
  CheckIcon,
  CloseIcon,
  MenuIcon,
  LogOutIcon,
  SearchIcon,
  InfoIcon,
  AlertCircleIcon,
} from "./components/Icons";
import { FormattedContent, SourcesSection } from "./components/FormattedMessage";
import "./App.css";

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".pdf", ".txt", ".md"];

const STARTER_PROMPTS = [
  "Summarize this document in a few key points",
  "What are the main topics covered?",
  "Highlight the most important takeaways",
];

function formatSize(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(dateStr) {
  if (!dateStr) return "";
  return new Date(dateStr).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getFileType(doc) {
  const name = (doc?.originalName || "").toLowerCase();
  if (doc?.mimeType === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (doc?.mimeType === "text/markdown" || name.endsWith(".md")) return "md";
  return "txt";
}

function getInitials(name, email) {
  const source = (name || email || "U").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export default function Dashboard({ user, onLogout, previewMode = false }) {
  const [documents, setDocuments] = useState([]);
  const [activeDocId, setActiveDocId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [chatHistory, setChatHistory] = useState([]);
  const [historyQuery, setHistoryQuery] = useState("");
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadingFileName, setUploadingFileName] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isCompactViewport, setIsCompactViewport] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth <= 1180 : false
  );
  const [historyOpen, setHistoryOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth > 1180 : true
  );
  const [aboutOpen, setAboutOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const toastTimerRef = useRef(null);

  const activeDocument =
    documents.find((doc) => doc._id === activeDocId) || documents[0] || null;

  const showToast = useCallback((message, type = "success") => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ message, type });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1180px)");
    const handleChange = (e) => {
      setIsCompactViewport(e.matches);
      if (e.matches) {
        setHistoryOpen(false);
      }
    };
    setIsCompactViewport(mq.matches);
    mq.addEventListener("change", handleChange);
    return () => mq.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setAboutOpen(false);
        setConfirmDeleteId(null);
        setSidebarOpen(false);
        if (isCompactViewport) setHistoryOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isCompactViewport]);

  const loadDocuments = useCallback(async () => {
    if (previewMode) return;
    try {
      const docs = await fetchDocuments();
      setDocuments(docs);
      setActiveDocId((current) =>
        docs.some((doc) => doc._id === current) ? current : docs[0]?._id || null
      );
    } catch (err) {
      showToast(err.message, "error");
    }
  }, [previewMode, showToast]);

  const loadChatHistory = useCallback(
    async (documentId) => {
      if (previewMode || !documentId) {
        setChatHistory([]);
        return;
      }
      try {
        const history = await fetchChatHistory(documentId);
        setChatHistory(history);
      } catch (err) {
        showToast(err.message, "error");
      }
    },
    [previewMode, showToast]
  );

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  useEffect(() => {
    loadChatHistory(activeDocId);
    setMessages([]);
    setHistoryQuery("");
    setConfirmDeleteId(null);
  }, [activeDocId, loadChatHistory]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [question]);

  const filteredHistory = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return chatHistory;
    return chatHistory.filter(
      (item) =>
        item.question?.toLowerCase().includes(q) ||
        item.answer?.toLowerCase().includes(q)
    );
  }, [chatHistory, historyQuery]);

  async function handleUpload(file) {
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const isAllowedExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (!isAllowedExt) {
      showToast("Only PDF, TXT, and Markdown (.md) files are supported.", "error");
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      showToast("File exceeds the 10 MB upload limit.", "error");
      return;
    }

    setUploading(true);
    setUploadingFileName(file.name);
    try {
      const doc = await uploadDocument(file);
      setDocuments((prev) => [doc, ...prev.filter((item) => item._id !== doc._id)]);
      setActiveDocId(doc._id);
      setSidebarOpen(false);
      showToast(`"${doc.originalName}" uploaded and indexed.`);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setUploading(false);
      setUploadingFileName("");
    }
  }

  function onFileSelect(e) {
    handleUpload(e.target.files?.[0]);
    e.target.value = "";
  }

  function onDrop(e) {
    e.preventDefault();
    setDragOver(false);
    handleUpload(e.dataTransfer.files?.[0]);
  }

  async function handleDelete(docId) {
    try {
      await deleteDocument(docId);
      setDocuments((prev) => {
        const next = prev.filter((doc) => doc._id !== docId);
        setActiveDocId((current) =>
          current === docId ? next[0]?._id || null : current
        );
        return next;
      });
      setConfirmDeleteId(null);
      showToast("Document removed.");
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function selectDocument(docId) {
    setActiveDocId(docId);
    setConfirmDeleteId(null);
    setSidebarOpen(false);
  }

  function handleNewChat() {
    setMessages([]);
    setQuestion("");
    setSidebarOpen(false);
    textareaRef.current?.focus();
  }

  function loadHistoryItem(item) {
    setMessages([
      { role: "user", content: item.question },
      {
        role: "assistant",
        content: item.answer,
        sources: Array.isArray(item.sources) ? item.sources : [],
      },
    ]);
    if (isCompactViewport) {
      setHistoryOpen(false);
    }
  }

  async function submitQuestion(rawQuestion) {
    const q = rawQuestion.trim();
    if (!q || loading || !activeDocument) return;

    setQuestion("");
    const history = messages
      .slice(-6)
      .filter((m) => !m.isError)
      .map(({ role, content }) => ({ role, content }));

    setMessages((prev) => [
      ...prev,
      { role: "user", content: q },
      { role: "assistant", content: "", sources: [] },
    ]);
    setLoading(true);

    try {
      const result = await askQuestion(q, activeDocument._id, history);
      setMessages((prev) => {
        const updated = [...prev];
        updated[updated.length - 1] = {
          role: "assistant",
          content: result.answer,
          sources: Array.isArray(result.sources) ? result.sources : [],
        };
        return updated;
      });

      const historyData = await fetchChatHistory(activeDocument._id);
      setChatHistory(historyData);
    } catch (err) {
      setMessages((prev) => {
        const updated = [...prev];
        updated[updated.length - 1] = {
          role: "assistant",
          content: err.message || "Something went wrong while generating the answer.",
          isError: true,
        };
        return updated;
      });
    } finally {
      setLoading(false);
    }
  }

  function handleAsk(e) {
    e.preventDefault();
    submitQuestion(question);
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitQuestion(question);
    }
  }

  const anyDrawerOpen = sidebarOpen || (historyOpen && isCompactViewport);

  return (
    <div className="app-shell">
      <div
        className={`drawer-backdrop ${anyDrawerOpen ? "open" : ""}`}
        onClick={() => {
          setSidebarOpen(false);
          if (isCompactViewport) setHistoryOpen(false);
        }}
        aria-hidden="true"
      />

      {/* Shared hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.txt,.md"
        onChange={onFileSelect}
        className="sr-only"
        aria-label="Upload document"
      />

      {/* Left Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`} aria-label="Documents sidebar">
        <div className="sidebar-top">
          <DocLensLogo size={28} />
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="sidebar-actions">
          <button
            type="button"
            className="new-chat-btn"
            onClick={handleNewChat}
            disabled={!activeDocument || (messages.length === 0 && !question)}
          >
            <MessagePlusIcon size={15} />
            <span>New Chat</span>
          </button>
        </div>

        <div className="sidebar-upload">
          <div
            className={`upload-zone ${dragOver ? "drag-over" : ""} ${uploading ? "uploading" : ""}`}
            onClick={() => !uploading && fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            role="button"
            tabIndex={0}
            aria-label="Upload a PDF, TXT, or Markdown document"
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                if (!uploading) fileInputRef.current?.click();
              }
            }}
          >
            <div className="upload-icon-wrap">
              {uploading ? (
                <span className="spinner" aria-hidden="true" />
              ) : (
                <UploadCloudIcon size={17} />
              )}
            </div>
            <div className="upload-title" title={uploading ? uploadingFileName : undefined}>
              {uploading ? `Indexing ${uploadingFileName}...` : "Drop file or click to upload"}
            </div>
            <div className="upload-hint">PDF, TXT, MD · Max 10 MB</div>
            {uploading && (
              <div className="upload-progress-track" aria-hidden="true">
                <div className="upload-progress-bar" />
              </div>
            )}
          </div>
        </div>

        <div className="doc-list-header">
          <div className="section-label-row">
            <span className="section-label">Documents</span>
            <span className="doc-count-badge">{documents.length}</span>
          </div>
        </div>

        <div className="doc-list">
          {documents.length === 0 ? (
            <div className="empty-list-note">
              No documents yet. Upload a PDF, TXT, or Markdown file to begin.
            </div>
          ) : (
            documents.map((doc) => {
              const type = getFileType(doc);
              const isSelected = activeDocument?._id === doc._id;
              const isConfirming = confirmDeleteId === doc._id;

              return (
                <div
                  key={doc._id}
                  className={`doc-item ${isSelected ? "selected" : ""}`}
                  onClick={() => selectDocument(doc._id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      selectDocument(doc._id);
                    }
                  }}
                >
                  <div className={`doc-type-badge ${type}`}>{type.toUpperCase()}</div>
                  <div className="doc-info">
                    <div className="doc-name" title={doc.originalName}>
                      {doc.originalName}
                    </div>
                    <div className="doc-meta">
                      {formatSize(doc.size)} · {doc.chunkCount} chunks
                    </div>
                  </div>
                  <div className="doc-actions" onClick={(e) => e.stopPropagation()}>
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          className="doc-icon-btn confirm-danger"
                          onClick={() => handleDelete(doc._id)}
                          title="Confirm delete"
                          aria-label={`Confirm delete ${doc.originalName}`}
                        >
                          <CheckIcon size={14} />
                        </button>
                        <button
                          type="button"
                          className="doc-icon-btn"
                          onClick={() => setConfirmDeleteId(null)}
                          title="Cancel"
                          aria-label="Cancel delete"
                        >
                          <CloseIcon size={14} />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="doc-icon-btn danger"
                        onClick={() => setConfirmDeleteId(doc._id)}
                        title="Delete document"
                        aria-label={`Delete ${doc.originalName}`}
                      >
                        <TrashIcon size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="sidebar-footer">
          <div className="user-row">
            <div className="user-avatar" aria-hidden="true">
              {getInitials(user.name, user.email)}
            </div>
            <div className="user-meta">
              <div className="user-name" title={user.name}>
                {user.name}
              </div>
              <div className="user-email" title={user.email}>
                {user.email}
              </div>
            </div>
            <button
              type="button"
              className="logout-icon-btn"
              onClick={onLogout}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOutIcon size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="workspace">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open documents menu"
            >
              <MenuIcon size={18} />
            </button>

            <div className="active-doc-chip">
              <span className="active-doc-icon">
                <FileTextIcon size={17} />
              </span>
              <div className="active-doc-text">
                <div className="active-doc-name" title={activeDocument?.originalName}>
                  {activeDocument ? activeDocument.originalName : "DocLens Workspace"}
                </div>
                <div className="active-doc-sub">
                  {activeDocument
                    ? `${formatSize(activeDocument.size)} · ${activeDocument.chunkCount} indexed chunks · ${formatDate(activeDocument.createdAt)}`
                    : "Your Documents. Your Knowledge. One Conversation."}
                </div>
              </div>
            </div>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className={`toolbar-btn ${historyOpen ? "active" : ""}`}
              onClick={() => setHistoryOpen((prev) => !prev)}
              aria-expanded={historyOpen}
              aria-label="Toggle chat history"
            >
              <HistoryIcon size={15} />
              <span className="toolbar-label">History</span>
              {activeDocument && chatHistory.length > 0 && (
                <span className="toolbar-count">{chatHistory.length}</span>
              )}
            </button>

            <button
              type="button"
              className="toolbar-btn toolbar-icon-only"
              onClick={() => setAboutOpen(true)}
              title="About DocLens"
              aria-label="About DocLens"
            >
              <InfoIcon size={16} />
            </button>
          </div>
        </header>

        <div className="workspace-body">
          <section className="chat-column" aria-label="Conversation">
            <div className="messages-scroll">
              <div className="messages-container">
                {!activeDocument && !loading && (
                  <div className="empty-state">
                    <div className="empty-state-icon">
                      <UploadCloudIcon size={22} />
                    </div>
                    <h2>Welcome to DocLens</h2>
                    <p>
                      Upload a PDF, TXT, or Markdown document to start asking
                      questions and get answers grounded directly in your content.
                    </p>
                    <div
                      className={`empty-upload-card ${dragOver ? "drag-over" : ""} ${uploading ? "uploading" : ""}`}
                      onClick={() => !uploading && fileInputRef.current?.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOver(true);
                      }}
                      onDragLeave={() => setDragOver(false)}
                      onDrop={onDrop}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          if (!uploading) fileInputRef.current?.click();
                        }
                      }}
                    >
                      <div className="empty-upload-card-title">
                        {uploading
                          ? `Processing ${uploadingFileName}...`
                          : "Drop a document here or click to browse"}
                      </div>
                      <div className="empty-upload-card-hint">
                        Supported formats: PDF, TXT, MD · Maximum file size: 10 MB
                      </div>
                      {uploading && (
                        <div className="upload-progress-track" aria-hidden="true">
                          <div className="upload-progress-bar" />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {activeDocument && messages.length === 0 && !loading && (
                  <div className="empty-state">
                    <div className="empty-state-icon">
                      <DocLensMark size={28} />
                    </div>
                    <h2>Ask about your document</h2>
                    <p>
                      Currently chatting with{" "}
                      <strong>{activeDocument.originalName}</strong>. Try one of
                      these questions or write your own below.
                    </p>
                    <div className="starter-grid">
                      {STARTER_PROMPTS.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          className="starter-chip"
                          onClick={() => submitQuestion(prompt)}
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {messages.map((msg, i) => {
                  const isPendingAssistant =
                    loading && i === messages.length - 1 && msg.role === "assistant";

                  if (msg.role === "user") {
                    return (
                      <div key={i} className="message-row user">
                        <div className="user-bubble">{msg.content}</div>
                      </div>
                    );
                  }

                  return (
                    <div key={i} className="message-row assistant">
                      <div className={`assistant-card ${msg.isError ? "is-error" : ""}`}>
                        <div className="assistant-header">
                          <span className="assistant-author">
                            <DocLensMark size={18} />
                            DocLens
                          </span>
                        </div>

                        {msg.isError ? (
                          <div className="error-text" role="alert">
                            <AlertCircleIcon size={16} />
                            <span>{msg.content}</span>
                          </div>
                        ) : isPendingAssistant && !msg.content ? (
                          <div className="assistant-thinking" role="status">
                            <div className="loading-dots" aria-hidden="true">
                              <span />
                              <span />
                              <span />
                            </div>
                            <span>Searching document and generating answer...</span>
                          </div>
                        ) : (
                          <>
                            <FormattedContent content={msg.content} />
                            {isPendingAssistant && (
                              <span className="stream-cursor" aria-hidden="true" />
                            )}
                            <SourcesSection sources={msg.sources} />
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}

                <div ref={messagesEndRef} />
              </div>
            </div>

            <div className="composer-area">
              <div className="composer-inner">
                <form className="composer-box" onSubmit={handleAsk}>
                  <textarea
                    ref={textareaRef}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={
                      activeDocument
                        ? `Ask a question about ${activeDocument.originalName}...`
                        : "Upload a document to start asking questions..."
                    }
                    rows={1}
                    disabled={loading || !activeDocument}
                    aria-label="Question input"
                  />
                  <button
                    type="submit"
                    className="send-btn"
                    disabled={loading || !question.trim() || !activeDocument}
                    title="Send message"
                    aria-label="Send message"
                  >
                    {loading ? (
                      <span className="spinner spinner-light" aria-hidden="true" />
                    ) : (
                      <SendIcon size={16} />
                    )}
                  </button>
                </form>

                <div className="composer-meta">
                  <span>
                    {activeDocument
                      ? "Answers are grounded in your selected document."
                      : "Supported: PDF, TXT, MD (up to 10 MB)"}
                  </span>
                  <span className="shortcut-hint">Enter to send · Shift + Enter for new line</span>
                </div>

                <footer className="app-footer">
                  © Deepak Kumar Gupta. All rights reserved. ·{" "}
                  <span>Built by Deepak Kumar Gupta</span>
                </footer>
              </div>
            </div>
          </section>

          {/* Right Chat History Drawer */}
          {historyOpen && (
            <aside className="history-panel" aria-label="Chat history">
              <div className="history-header">
                <h2>Chat History</h2>
                <button
                  type="button"
                  className="doc-icon-btn"
                  onClick={() => setHistoryOpen(false)}
                  aria-label="Close chat history"
                >
                  <CloseIcon size={16} />
                </button>
              </div>

              {activeDocument && (
                <div className="history-doc-bar">
                  <div className="history-doc-pill" title={activeDocument.originalName}>
                    <FileTextIcon size={13} />
                    <span>{activeDocument.originalName}</span>
                  </div>
                </div>
              )}

              {activeDocument && chatHistory.length > 0 && (
                <div className="history-search">
                  <div className="history-search-wrap">
                    <SearchIcon size={14} />
                    <input
                      type="search"
                      value={historyQuery}
                      onChange={(e) => setHistoryQuery(e.target.value)}
                      placeholder="Filter history..."
                      aria-label="Filter chat history"
                    />
                  </div>
                </div>
              )}

              <div className="history-list">
                {!activeDocument ? (
                  <div className="empty-list-note">
                    Select or upload a document to view its conversation history.
                  </div>
                ) : chatHistory.length === 0 ? (
                  <div className="empty-list-note">
                    No questions asked for this document yet.
                  </div>
                ) : filteredHistory.length === 0 ? (
                  <div className="empty-list-note">
                    No matching history items found.
                  </div>
                ) : (
                  filteredHistory.map((item) => (
                    <button
                      key={item._id}
                      type="button"
                      className="history-item"
                      onClick={() => loadHistoryItem(item)}
                    >
                      <div className="history-q">{item.question}</div>
                      <div className="history-item-meta">
                        <span>{formatDate(item.createdAt)}</span>
                        {Array.isArray(item.sources) && item.sources.length > 0 && (
                          <span>
                            {item.sources.length}{" "}
                            {item.sources.length === 1 ? "source" : "sources"}
                          </span>
                        )}
                      </div>
                    </button>
                  ))
                )}
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* About Modal */}
      {aboutOpen && (
        <div
          className="modal-overlay"
          onClick={() => setAboutOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="about-modal-title"
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div id="about-modal-title">
                <DocLensLogo size={30} />
              </div>
              <button
                type="button"
                className="doc-icon-btn"
                onClick={() => setAboutOpen(false)}
                aria-label="Close about dialog"
              >
                <CloseIcon size={17} />
              </button>
            </div>
            <div className="modal-body">
              <p className="modal-tagline">
                Your Documents. Your Knowledge. One Conversation.
              </p>
              <p>
                DocLens is an AI-powered document intelligence workspace. Upload
                your files, ask natural-language questions, and receive grounded
                answers with referenced excerpts from your documents.
              </p>
              <div className="modal-specs">
                <div>
                  <strong>Supported formats:</strong> PDF, TXT, Markdown (.md)
                </div>
                <div>
                  <strong>Max file size:</strong> 10 MB per upload
                </div>
                <div>
                  <strong>Follow-up context:</strong> Last 6 messages per conversation
                </div>
              </div>
              <div className="modal-credit">
                <div>© Deepak Kumar Gupta. All rights reserved.</div>
                <div>
                  <strong>Built by Deepak Kumar Gupta</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div className={`toast ${toast.type}`} role="status" aria-live="polite">
          {toast.type === "error" ? (
            <AlertCircleIcon size={16} />
          ) : (
            <CheckIcon size={16} />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            className="toast-close"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
          >
            <CloseIcon size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
