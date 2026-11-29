import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, ArrowDownRight, ArrowUpRight, BarChart3, Bell,
  BrainCircuit, CheckCircle2, ChevronDown, Database, FileText,
  LayoutDashboard, MessageSquare, MoreHorizontal, Plus, Search,
  Send, Settings, Sparkles, Upload, Users, Zap, RefreshCw,
  ArrowUpDown, Table2, X, LoaderCircle, LogOut
} from "lucide-react";

import {
  Area, AreaChart, Bar, BarChart, CartesianGrid,
  ResponsiveContainer, Tooltip, XAxis, YAxis
} from "recharts";

import { checkBackend } from "./services/api";
import "./App.css";
import Reports from "./components/Reports";

const API = "http://127.0.0.1:8000";

const revenueData = [
  { month: "Jan", revenue: 12000 },
  { month: "Feb", revenue: 18000 },
  { month: "Mar", revenue: 15000 },
  { month: "Apr", revenue: 24000 },
  { month: "May", revenue: 22000 },
  { month: "Jun", revenue: 31000 },
  { month: "Jul", revenue: 28000 },
  { month: "Aug", revenue: 39000 },
  { month: "Sep", revenue: 35000 },
  { month: "Oct", revenue: 46000 },
  { month: "Nov", revenue: 52000 },
  { month: "Dec", revenue: 61000 },
];

function App() {

  const workspaceUser = (() => {
    try {
      return JSON.parse(
        localStorage.getItem("insightiq_user") || "null"
      );
    } catch {
      return null;
    }
  })();

  const [backendStatus, setBackendStatus] = useState("checking");
  const [activePage, setActivePage] = useState("Overview");

  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [chatHistory, setChatHistory] = useState([]);
  const [activeChatId, setActiveChatId] = useState("current");
  const [isThinking, setIsThinking] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isThinking]);

  function startNewChat() {
    if (messages.length) {
      const firstQuestion = messages.find((item) => item.role === "user")?.content;
      setChatHistory((previous) => [
        { id: activeChatId, title: firstQuestion?.slice(0, 42) || "Previous chat", messages },
        ...previous.filter((item) => item.id !== activeChatId),
      ]);
    }
    setMessages([]);
    setActiveChatId(`chat-${Date.now()}`);
    setQuestion("");
  }

  function openPreviousChat(chat) {
    if (messages.length && activeChatId !== chat.id) {
      const firstQuestion = messages.find((item) => item.role === "user")?.content;
      setChatHistory((previous) => [
        { id: activeChatId, title: firstQuestion?.slice(0, 42) || "Previous chat", messages },
        ...previous.filter((item) => item.id !== activeChatId),
      ]);
    }
    setMessages(chat.messages);
    setActiveChatId(chat.id);
  }

  function updateMessages(updater) {
    setMessages((previous) => {
      const next = typeof updater === "function" ? updater(previous) : updater;
      return next;
    });
  }

  const fileInputRef = useRef(null);

  const [isUploading, setIsUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");
  const [uploadError, setUploadError] = useState(false);

  const [datasets, setDatasets] = useState([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState("");
  const [selectedDataset, setSelectedDataset] = useState(null);

  const [loadingDatasets, setLoadingDatasets] = useState(false);
  const [datasetError, setDatasetError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [sortColumn, setSortColumn] = useState("");
  const [sortDirection, setSortDirection] = useState("asc");

  useEffect(() => {
    testBackend();
    loadDatasets();
  }, []);

  useEffect(() => {
    if (activePage === "Data Explorer") {
      loadDatasets();
    }
  }, [activePage]);

  async function testBackend() {
    try {
      const result = await checkBackend();
      setBackendStatus(
        result.status === "healthy" ? "connected" : "error"
      );
    } catch {
      setBackendStatus("error");
    }
  }

  async function loadDatasets() {
    setLoadingDatasets(true);
    setDatasetError("");

    try {
      const response = await fetch(`${API}/api/datasets`);

      if (!response.ok) {
        throw new Error("Could not load datasets.");
      }

      const result = await response.json();
      setDatasets(result);

      if (result.length > 0) {
        const currentExists = result.some(
          (item) => item.id === selectedDatasetId
        );

        if (!currentExists) {
          await loadDataset(result[0].id);
        }
      } else {
        setSelectedDatasetId("");
        setSelectedDataset(null);
      }
    } catch (error) {
      setDatasetError(error.message);
    } finally {
      setLoadingDatasets(false);
    }
  }

  async function loadDataset(datasetId) {
    if (!datasetId) return;

    setDatasetError("");
    setSelectedDataset(null);
    setSelectedDatasetId(datasetId);
    setSearchTerm("");
    setSortColumn("");

    try {
      const response = await fetch(
        `${API}/api/datasets/${datasetId}`
      );

      if (!response.ok) {
        throw new Error("Could not load this dataset.");
      }

      const result = await response.json();
      setSelectedDataset(result);
    } catch (error) {
      setDatasetError(error.message);
    }
  }

  function openFilePicker() {
    setUploadMessage("");
    setUploadError(false);
    fileInputRef.current?.click();
  }

  async function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;

const allowed = [".csv", ".xlsx", ".xls", ".docx"];

const valid = allowed.some((ext) =>
  file.name.toLowerCase().endsWith(ext)
);

if (!valid) {
  setUploadError(true);
  setUploadMessage(
    "Please select a CSV, Excel (.xlsx/.xls), or Word (.docx) file."
  );
  event.target.value = "";
  return;
}

    const formData = new FormData();
    formData.append("file", file);

    setIsUploading(true);
    setUploadMessage("");
    setUploadError(false);

    try {
      const response = await fetch(`${API}/api/datasets/upload`, {
        method: "POST",
        body: formData,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.detail || "Upload failed.");
      }

      setUploadMessage(
        `Successfully uploaded ${result.filename} — ${result.rows} rows and ${result.columns} columns.`
      );

      await loadDatasets();
      await loadDataset(result.id);

    } catch (error) {
      setUploadError(true);
      setUploadMessage(error.message);
    } finally {
      setIsUploading(false);
      event.target.value = "";
    }
  }

  async function handleAskQuestion(event) {
    event.preventDefault();
        const userQuestion = question.trim();

    if (!userQuestion) return;

    if (!selectedDatasetId) {
      setMessages((previous) => [
        ...previous,
        { role: "user", content: userQuestion },
        {
          role: "assistant",
          content:
            "Please upload and select a dataset first, then ask me a question about it.",
        },
      ]);

      setQuestion("");
      setShowChat(true);
      return;
    }

    const conversationHistory = messages.map((message) => ({
      role: message.role,
      content: message.content,
    }));

    setMessages((previous) => [
      ...previous,
      { role: "user", content: userQuestion },
    ]);

    setQuestion("");
    setShowChat(true);

    setIsThinking(true);

    try {
      const response = await fetch(`${API}/api/ai/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          dataset_id: selectedDatasetId,
          message: userQuestion,
          history: conversationHistory,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.detail ||
            result.error ||
            "Gemini could not answer this question."
        );
      }

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: result.answer || "Gemini returned an empty response.",
        },
      ]);
    } catch (error) {
      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: `Sorry, I couldn't get an answer. ${error.message}`,
        },
      ]);
    } finally {
      setIsThinking(false);
    }
  }

  function handleSort(column) {
    if (sortColumn === column) {
      setSortDirection((previous) =>
        previous === "asc" ? "desc" : "asc"
      );
    } else {
      setSortColumn(column);
      setSortDirection("asc");
    }
  }

const rows = selectedDataset?.data || [];

const columns = Array.isArray(selectedDataset?.column_names)
  ? selectedDataset.column_names
  : Array.isArray(selectedDataset?.columns)
  ? selectedDataset.columns
  : rows.length > 0
  ? Object.keys(rows[0])
  : [];

const datasetRowCount =
  selectedDataset?.row_count ??
  (Array.isArray(selectedDataset?.rows)
    ? selectedDataset.rows.length
    : selectedDataset?.rows) ??
  rows.length;

const datasetColumnCount =
  selectedDataset?.column_count ??
  (Array.isArray(selectedDataset?.columns)
    ? selectedDataset.columns.length
    : selectedDataset?.columns) ??
  columns.length;

  const filteredRows = useMemo(() => {
    let result = [...rows];

    if (searchTerm.trim()) {
      const search = searchTerm.toLowerCase();

      result = result.filter((row) =>
        Object.values(row).some((value) =>
          String(value ?? "").toLowerCase().includes(search)
        )
      );
    }

    if (sortColumn) {
      result.sort((a, b) => {
        const first = a[sortColumn];
        const second = b[sortColumn];

        const firstNumber = Number(first);
        const secondNumber = Number(second);

        let comparison;

        if (
          first !== "" &&
          second !== "" &&
          Number.isFinite(firstNumber) &&
          Number.isFinite(secondNumber)
        ) {
          comparison = firstNumber - secondNumber;
        } else {
          comparison = String(first ?? "").localeCompare(
            String(second ?? "")
          );
        }

        return sortDirection === "asc" ? comparison : -comparison;
      });
    }

    return result;
  }, [rows, searchTerm, sortColumn, sortDirection]);

  const numericSummary = useMemo(() => {
    if (!rows.length) return null;

    const getAverage = (column) => {
      const values = rows
        .map((row) => Number(row[column]))
        .filter(Number.isFinite);

      if (!values.length) return null;

      return (
        values.reduce((sum, value) => sum + value, 0) /
        values.length
      );
    };

    return {
      pressureRuns: getAverage("pressure_runs"),
      ballsFaced: getAverage("balls_faced"),
      strikeRate: getAverage("strike_rate"),
      totalRows: rows.length,
    };
  }, [rows]);

 const datasetChart = useMemo(() => {
  if (!rows.length || !columns.length) {
    return {
      data: [],
      metric: "",
      title: "Dataset overview",
      subtitle: "Upload a dataset to see analytics",
    };
  }

  const normalizedColumns = columns.map((column) => ({
    original: column,
    normalized: column.toLowerCase().replace(/[^a-z0-9]/g, ""),
  }));

  const findColumn = (candidates) => {
    for (const candidate of candidates) {
      const found = normalizedColumns.find(
        (column) => column.normalized === candidate
      );

      if (found) return found.original;
    }

    return null;
  };

  const nameColumn =
    findColumn([
      "battername",
      "strikername",
      "bowlername",
      "playername",
      "name",
      "player",
      "teamname",
      "team",
    ]) || columns.find((column) =>
      rows.some((row) => typeof row[column] === "string")
    );

  let metricColumn = null;
  let chartTitle = "Dataset overview";

  // Batting dataset
  if (findColumn(["pressureruns", "runs", "totalruns"])) {
    metricColumn = findColumn([
      "pressureruns",
      "runs",
      "totalruns",
    ]);
    chartTitle = "Batting performance";
  }

  // Bowling dataset
  else if (findColumn(["wickets", "totalwickets"])) {
    metricColumn = findColumn([
      "wickets",
      "totalwickets",
    ]);
    chartTitle = "Bowling performance";
  }

  // Other datasets: find a useful numeric column
  else {
    metricColumn = columns.find((column) => {
      const normalized = column.toLowerCase().replace(/[^a-z0-9]/g, "");

      if (
        normalized.includes("id") ||
        normalized.includes("rank") ||
        normalized.includes("index")
      ) {
        return false;
      }

      return rows.some((row) => {
        const value = row[column];

        return (
          value !== null &&
          value !== undefined &&
          value !== "" &&
          Number.isFinite(Number(value))
        );
      });
    });
  }

  if (!metricColumn) {
    return {
      data: [],
      metric: "",
      title: chartTitle,
      subtitle: "No numeric column available for visualization",
    };
  }

  const chartData = rows
    .map((row, index) => ({
      name: String(
        nameColumn ? row[nameColumn] : `Record ${index + 1}`
      ),
      value: Number(row[metricColumn]),
    }))
    .filter((item) => Number.isFinite(item.value))
    .sort((a, b) => b.value - a.value)
    .slice(0, 10);

  return {
    data: chartData,
    metric: metricColumn,
    title: chartTitle,
    subtitle: `Top 10 records by ${metricColumn.replace(/_/g, " ")}`,
  };
}, [rows, columns]);

  const navigation = [
    { name: "Overview", icon: LayoutDashboard },
    { name: "AI Assistant", icon: MessageSquare },
    { name: "Data Explorer", icon: Database },
    { name: "Reports", icon: FileText },
  ];

  return (
    <div className="app-shell">
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.xlsx,.xls,.docx"
        hidden
        onChange={handleFileChange}
      />

      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <BrainCircuit size={23} />
          </div>
          <div>
            <h2>InsightIQ</h2>
            <span>AI DATA ANALYST</span>
          </div>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="sidebar-nav">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.name}
                className={`nav-item ${
                  activePage === item.name ? "active" : ""
                }`}
                onClick={() => {
                  setActivePage(item.name);
                  if (item.name === "AI Assistant") {
                    setShowChat(true);
                  }
                }}
              >
                <Icon size={18} />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        
<div className="sidebar-bottom">
  <div className="profile">
    <div className="profile-avatar">
      {(workspaceUser?.name || "U")
        .charAt(0)
        .toUpperCase()}
    </div>

    <div className="profile-info">
      <strong>
        {workspaceUser?.name || "My Workspace"}
      </strong>
      <span>
        {workspaceUser?.email || "Free workspace"}
      </span>
    </div>

    <button
      type="button"
      className="profile-logout"
      title="Logout"
      aria-label="Logout"
      onClick={() =>
        window.dispatchEvent(
          new Event("insightiq:logout")
        )
      }
    >
      <LogOut size={18} />
    </button>
  </div>
</div>

      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb-divider">/</span>
            <strong>{activePage}</strong>
          </div>

          <div className="topbar-actions">
            <div className={`backend-status ${backendStatus}`}>
              <span className="status-dot"></span>
              {backendStatus === "connected"
                ? "Backend connected"
                : backendStatus === "checking"
                ? "Connecting..."
                : "Backend offline"}
            </div>
            <button className="icon-button" title="Notifications">
              <Bell size={18} />
            </button>
          </div>
        </header>

        {activePage === "Overview" && (
          <section className="page-content">
            <div className="page-heading">
              <div>
                <span className="eyebrow">YOUR ANALYTICS WORKSPACE</span>
                <h1>Good afternoon</h1>
                <p>Turn your data into decisions with AI-powered analytics.</p>
              </div>

              <button className="primary-button" onClick={openFilePicker}>
                <Upload size={17} />
                Upload dataset
              </button>
            </div>

            {uploadMessage && (
              <div className={`upload-message ${uploadError ? "error" : "success"}`}>
                {uploadError ? <X size={17} /> : <CheckCircle2 size={17} />}
                {uploadMessage}
              </div>
            )}

            <div className="overview-grid">
              <div className="metric-card">
                <div className="metric-top">
                  <span>Datasets</span>
                  <div className="metric-icon purple">
                    <Database size={19} />
                  </div>
                </div>
                <h2>{datasets.length}</h2>
                <span className="metric-caption">Available in workspace</span>
              </div>

              <div className="metric-card">
                <div className="metric-top">
                  <span>Total records</span>
                  <div className="metric-icon blue">
                    <Table2 size={19} />
                  </div>
                </div>
                <h2>{datasetRowCount || "—"}</h2>
                <span className="metric-caption">In selected dataset</span>
              </div>

              <div className="metric-card">
                <div className="metric-top">
                  <span>Data columns</span>
                  <div className="metric-icon green">
                    <BarChart3 size={19} />
                  </div>
                </div>
                <h2>{datasetColumnCount || "—"}</h2>
                <span className="metric-caption">Available fields</span>
              </div>

              <div className="metric-card">
                <div className="metric-top">
                  <span>AI status</span>
                  <div className="metric-icon orange">
                    <Sparkles size={19} />
                  </div>
                </div>
                <h2 className="status-heading">
                  {backendStatus === "connected" ? "Ready" : "Waiting"}
                </h2>
                <span className="metric-caption">Gemini assistant connection</span>
              </div>
            </div>

            <div className="dashboard-grid">
              <div className="panel chart-panel">
  <div className="panel-heading">
    <div>
      <h3>{datasetChart.title}</h3>
      <p>{datasetChart.subtitle}</p>
    </div>

    <span className="panel-tag">
      {datasetChart.data.length ? "TOP 10" : "NO DATA"}
    </span>
  </div>

  {datasetChart.data.length > 0 ? (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart
        data={datasetChart.data}
        margin={{ top: 10, right: 10, left: 0, bottom: 5 }}
      >
        <CartesianGrid
          strokeDasharray="3 3"
          vertical={false}
        />

        <XAxis
          dataKey="name"
          tick={{ fontSize: 11 }}
          interval={0}
          angle={-15}
          textAnchor="end"
          height={55}
        />

        <YAxis tick={{ fontSize: 11 }} />

        <Tooltip
          formatter={(value) => [
            value,
            datasetChart.metric.replace(/_/g, " "),
          ]}
        />

        <Bar
          dataKey="value"
          fill="#8b7cff"
          radius={[6, 6, 0, 0]}
          animationDuration={700}
        />
      </BarChart>
    </ResponsiveContainer>
  ) : (
    <div className="empty-chart">
      <BarChart3 size={30} />
      <strong>No numeric data available</strong>
      <span>Upload a dataset containing numeric columns.</span>
    </div>
  )}
</div>

              <div className="panel recent-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Your datasets</h3>
                    <p>Recently available files</p>
                  </div>
                  <button className="text-button" onClick={() => setActivePage("Data Explorer")}>
                    View all
                  </button>
                </div>

                {datasets.length ? (
                  <div className="dataset-list">
                    {datasets.slice(0, 5).map((dataset) => (
                      <button
                        className="dataset-list-item"
                        key={dataset.id}
                        onClick={() => {
                          loadDataset(dataset.id);
                          setActivePage("Data Explorer");
                        }}
                      >
                        <div className="file-icon">
                          <FileText size={18} />
                        </div>
                        <div className="dataset-list-info">
                          <strong>{dataset.filename}</strong>
                          <span>{dataset.rows} rows · {dataset.columns} columns</span>
                        </div>
                        <ArrowUpRight size={16} />
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state compact">
                    <Database size={25} />
                    <strong>No datasets yet</strong>
                    <span>Upload your first dataset to begin.</span>
                  </div>
                )}
              </div>
            </div>

            <div className="assistant-banner">
              <div className="assistant-banner-icon">
                <Sparkles size={24} />
              </div>
              <div>
                <span>MEET YOUR AI DATA ANALYST</span>
                <h3>Have a question about your data?</h3>
                <p>Ask questions in plain English and get insights in seconds.</p>
              </div>
              <button
                className="primary-button"
                onClick={() => {
                  setActivePage("AI Assistant");
                  setShowChat(true);
                }}
              >
                Open AI Assistant <ArrowUpRight size={16} />
              </button>
            </div>
          </section>
        )}
                {activePage === "Data Explorer" && (
          <section className="page-content">
            <div className="page-heading">
              <div>
                <span className="eyebrow">EXPLORE YOUR DATA</span>
                <h1>Data Explorer</h1>
                <p>Inspect, search, and understand your uploaded datasets.</p>
              </div>

              <button className="primary-button" onClick={openFilePicker}>
                <Upload size={17} />
                Upload dataset
              </button>
            </div>

            {datasetError && (
              <div className="upload-message error">
                <X size={17} />
                {datasetError}
              </div>
            )}

            <div className="panel explorer-panel">
              <div className="explorer-toolbar">
                <div className="dataset-selector">
                  <Database size={18} />
                  <select
                    value={selectedDatasetId}
                    onChange={(event) => loadDataset(event.target.value)}
                  >
                    <option value="">Select a dataset</option>
                    {datasets.map((dataset) => (
                      <option key={dataset.id} value={dataset.id}>
                        {dataset.filename}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={15} />
                </div>

                <button
                  className="icon-button"
                  onClick={loadDatasets}
                  title="Refresh datasets"
                >
                  <RefreshCw size={17} />
                </button>
              </div>

              {loadingDatasets ? (
                <div className="empty-state">
                  <LoaderCircle className="spin" size={28} />
                  <strong>Loading datasets...</strong>
                </div>
              ) : selectedDataset ? (
                <>
                  <div className="dataset-summary">
                    <div>
                      <span>FILE NAME</span>
                      <strong>{selectedDataset.filename || "Dataset"}</strong>
                    </div>
                    <div>
                      <span>ROWS</span>
                      <strong>{selectedDataset.row_count ?? rows.length}</strong>
                    </div>
                    <div>
                      <span>COLUMNS</span>
                      <strong>{selectedDataset.column_count ?? columns.length}</strong>
                    </div>
                  </div>

                  <div className="table-toolbar">
                    <div className="table-search">
                      <Search size={17} />
                      <input
                        type="text"
                        placeholder="Search records..."
                        value={searchTerm}
                        onChange={(event) => setSearchTerm(event.target.value)}
                      />
                    </div>
                    <span className="table-count">
                      {filteredRows.length} records
                    </span>
                  </div>

                  <div className="data-table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          {columns.map((column) => (
                            <th key={column}>
                              <button
                                className="sort-button"
                                onClick={() => handleSort(column)}
                              >
                                {column}
                                <ArrowUpDown size={13} />
                              </button>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {filteredRows.length ? (
                          filteredRows.map((row, index) => (
                            <tr key={index}>
                              {columns.map((column) => (
                                <td key={column}>
                                  {String(row[column] ?? "—")}
                                </td>
                              ))}
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={Math.max(columns.length, 1)}>
                              No matching records found.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <div className="empty-state">
                  <Database size={32} />
                  <strong>No dataset selected</strong>
                  <span>Upload a CSV, Excel, or Word file to explore your data.</span>
                  <button className="primary-button" onClick={openFilePicker}>
                    <Upload size={16} />
                    Upload dataset
                  </button>
                </div>
              )}
            </div>
          </section>
        )}

        {activePage === "AI Assistant" && (
          <section className="page-content assistant-page">
            <div className="page-heading">
              <div>
                <span className="eyebrow">YOUR AI ANALYST</span>
                <h1>AI Assistant</h1>
                <p>Ask questions. Discover patterns. Make smarter decisions.</p>
              </div>

              <button className="secondary-button" onClick={startNewChat}>
                <Plus size={17} />
                New chat
              </button>
            </div>

            <div className="chat-workspace">
              <aside className="chat-sidebar">
                <button className="new-chat-button" onClick={startNewChat}>
                  <Plus size={17} />
                  New chat
                </button>

                <div className="chat-history-heading">RECENT CHATS</div>

                <div className="chat-history-list">
                  {chatHistory.length ? (
                    chatHistory.map((chat) => (
                      <button
                        key={chat.id}
                        className={`history-item ${
                          activeChatId === chat.id ? "selected" : ""
                        }`}
                        onClick={() => openPreviousChat(chat)}
                      >
                        <MessageSquare size={16} />
                        <span>{chat.title}</span>
                      </button>
                    ))
                  ) : (
                    <div className="history-empty">
                      Your conversations will appear here.
                    </div>
                  )}
                </div>

                <div className="chat-sidebar-footer">
                  <div className="chat-model-icon">
                    <Sparkles size={17} />
                  </div>
                  <div>
                    <strong>InsightIQ AI</strong>
                    <span>Powered by Gemini</span>
                  </div>
                </div>
              </aside>

              <div className="chat-main">
                <div className="chat-topbar">
                  <div className="chat-topbar-title">
                    <div className="chat-topbar-icon">
                      <BrainCircuit size={19} />
                    </div>
                    <div>
                      <strong>InsightIQ Assistant</strong>
                      <span>
                        <span className="online-dot"></span>
                        AI data analyst
                      </span>
                    </div>
                  </div>

                  <div className="chat-topbar-right">
                    <div className="chat-dataset-status">
                      <Database size={14} />
                      <span>
                        {selectedDataset?.filename || "No dataset selected"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="chat-messages">
                  {messages.length === 0 ? (
                    <div className="chat-welcome">
                      <div className="welcome-icon">
                        <Sparkles size={29} />
                      </div>

                      <span className="welcome-eyebrow">
                        YOUR PERSONAL DATA ANALYST
                      </span>

                      <h2>What would you like to know?</h2>

                      <p>
                        Ask me anything about your dataset. I'll analyse the
                        numbers and explain the insights in simple language.
                      </p>

                      <div className="suggestion-grid">
                        <button
                          className="suggestion-card"
                          onClick={() =>
                            setQuestion("Who has the highest pressure runs?")
                          }
                        >
                          <div className="suggestion-icon purple">
                            <BarChart3 size={18} />
                          </div>
                          <strong>Find top performers</strong>
                          <span>Who has the highest pressure runs?</span>
                          <ArrowUpRight size={15} />
                        </button>

                        <button
                          className="suggestion-card"
                          onClick={() =>
                            setQuestion(
                              "Compare Tim David and Rinku Singh pressure runs."
                            )
                          }
                        >
                          <div className="suggestion-icon blue">
                            <ArrowUpDown size={18} />
                          </div>
                          <strong>Compare players</strong>
                          <span>Compare Tim David and Rinku Singh.</span>
                          <ArrowUpRight size={15} />
                        </button>

                        <button
                          className="suggestion-card"
                          onClick={() =>
                            setQuestion("Give me a summary of this dataset.")
                          }
                        >
                          <div className="suggestion-icon green">
                            <Database size={18} />
                          </div>
                          <strong>Understand your data</strong>
                          <span>Give me a summary of this dataset.</span>
                          <ArrowUpRight size={15} />
                        </button>

                        <button
                          className="suggestion-card"
                          onClick={() =>
                            setQuestion(
                              "What are the most interesting insights in this dataset?"
                            )
                          }
                        >
                          <div className="suggestion-icon orange">
                            <Sparkles size={18} />
                          </div>
                          <strong>Discover insights</strong>
                          <span>Find interesting patterns in the data.</span>
                          <ArrowUpRight size={15} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="message-list">
                      {messages.map((message, index) => (
                        <div
                          key={`${activeChatId}-${index}`}
                          className={`message-row ${message.role}`}
                        >
                          {message.role === "assistant" && (
                            <div className="message-avatar">
                              <Sparkles size={17} />
                            </div>
                          )}

                          <div className="message-content">
                            <div className="message-author">
                              {message.role === "user"
                                ? "You"
                                : "InsightIQ"}
                            </div>

                            <div className="message-bubble">
                              <MessageContent content={message.content} />
                            </div>
                          </div>

                          {message.role === "user" && (
                            <div className="user-avatar">H</div>
                          )}
                        </div>
                      ))}

                      {isThinking && (
                        <div className="message-row assistant">
                          <div className="message-avatar">
                            <Sparkles size={17} />
                          </div>
                          <div className="message-content">
                            <div className="message-author">InsightIQ</div>
                            <div className="thinking-bubble">
                              <span></span>
                              <span></span>
                              <span></span>
                              <small>Analysing your data...</small>
                            </div>
                          </div>
                        </div>
                      )}

                      <div ref={messagesEndRef} />
                    </div>
                  )}
                </div>
                                <div className="chat-composer-area">
                  <form
                    className="chat-composer"
                    onSubmit={handleAskQuestion}
                  >
                    <textarea
                      value={question}
                      onChange={(event) => setQuestion(event.target.value)}
                      onKeyDown={(event) => {
                        if (
                          event.key === "Enter" &&
                          !event.shiftKey
                        ) {
                          event.preventDefault();
                          handleAskQuestion(event);
                        }
                      }}
                      placeholder="Ask anything about your dataset..."
                      rows={1}
                      disabled={isThinking}
                    />

                    <div className="composer-bottom">
                      <div className="composer-context">
                        <Database size={14} />
                        <span>
                          {selectedDataset
                            ? selectedDataset.filename
                            : "Upload a dataset to begin"}
                        </span>
                      </div>

                      <div className="composer-actions">
                        <span className="enter-hint">
                          Enter to send · Shift + Enter for new line
                        </span>

                        <button
                          type="submit"
                          className="send-button"
                          disabled={!question.trim() || isThinking}
                          title="Send message"
                        >
                          {isThinking ? (
                            <LoaderCircle className="spin" size={18} />
                          ) : (
                            <Send size={18} />
                          )}
                        </button>
                      </div>
                    </div>
                  </form>

                  <p className="chat-disclaimer">
                    InsightIQ can make mistakes. Verify important insights
                    against your original data.
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        
      {activePage === "Reports" && (
        <Reports
          dataset={selectedDataset}
          rowCount={datasetRowCount}
          columnCount={datasetColumnCount}
          onExplore={() => setActivePage("Data Explorer")}
          onAskAI={() => {
            setActivePage("AI Assistant");
            setShowChat(true);
            setQuestion(
              "Give me a detailed analysis and the most important insights from this dataset."
            );
          }}
        />
      )}

      </main>

      {showChat && activePage !== "AI Assistant" && (
        <div className="chat-floating-button">
          <button
            onClick={() => {
              setActivePage("AI Assistant");
              setShowChat(true);
            }}
          >
            <Sparkles size={18} />
            Ask InsightIQ
          </button>
        </div>
      )}
    </div>
  );
}

function MessageContent({ content }) {
  const lines = String(content || "").split("\n");
  const elements = [];

  let listItems = [];
  let listType = null;

  function flushList() {
    if (!listItems.length) return;

    if (listType === "number") {
      elements.push(
        <ol key={`list-${elements.length}`}>
          {listItems.map((item, index) => (
            <li key={index}>{formatInline(item)}</li>
          ))}
        </ol>
      );
    } else {
      elements.push(
        <ul key={`list-${elements.length}`}>
          {listItems.map((item, index) => (
            <li key={index}>{formatInline(item)}</li>
          ))}
        </ul>
      );
    }

    listItems = [];
    listType = null;
  }

  lines.forEach((line, index) => {
    const trimmed = line.trim();

    if (!trimmed) {
      flushList();
      return;
    }

    if (trimmed.startsWith("```")) {
      flushList();
      return;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      if (listType !== "bullet") {
        flushList();
        listType = "bullet";
      }

      listItems.push(trimmed.replace(/^[-*]\s+/, ""));
      return;
    }

    if (/^\d+[.)]\s+/.test(trimmed)) {
      if (listType !== "number") {
        flushList();
        listType = "number";
      }

      listItems.push(trimmed.replace(/^\d+[.)]\s+/, ""));
      return;
    }

    flushList();

    if (trimmed.startsWith("### ")) {
      elements.push(
        <h4 key={index}>{formatInline(trimmed.slice(4))}</h4>
      );
    } else if (trimmed.startsWith("## ")) {
      elements.push(
        <h3 key={index}>{formatInline(trimmed.slice(3))}</h3>
      );
    } else if (trimmed.startsWith("# ")) {
      elements.push(
        <h2 key={index}>{formatInline(trimmed.slice(2))}</h2>
      );
    } else {
      elements.push(
        <p key={index}>{formatInline(trimmed)}</p>
      );
    }
  });

  flushList();

  return <div className="formatted-message">{elements}</div>;
}

function formatInline(text) {
  const parts = String(text).split(/(\*\*.*?\*\*|`.*?`|\*.*?\*)/g);

  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }

    if (part.startsWith("`") && part.endsWith("`")) {
      return <code key={index}>{part.slice(1, -1)}</code>;
    }

    if (
      part.startsWith("*") &&
      part.endsWith("*") &&
      part.length > 2
    ) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }

    return part;
  });
}

export default App;