
import { useMemo, useState } from "react";
import {
  BarChart3,
  Download,
  FileText,
  Sparkles,
  Database,
  TrendingUp,
  Hash,
  Printer,
  Trophy,
  BrainCircuit,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  LoaderCircle,
  ShieldCheck,
  ShieldAlert,
  Info,
} from "lucide-react";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import "./Reports.css";
import { API_URL } from "../services/api";


// --------------------------------------------------
// GENERAL HELPERS
// --------------------------------------------------

function formatNumber(value, decimals = 2) {
  return Number(value).toLocaleString(undefined, {
    maximumFractionDigits: decimals,
  });
}

function normalize(value) {
  return String(value)
    .toLowerCase()
    .replace(/[\s_-]/g, "");
}

function isIdColumn(column) {
  const key = normalize(column);
  return key === "id" || key.endsWith("id");
}

function isLowerBetter(metric) {
  const key = normalize(metric);

  return [
    "economy",
    "bowlingaverage",
    "averagecost",
    "expenses",
    "cost",
    "errorrate",
    "defectrate",
    "loss",
  ].some((word) => key.includes(word));
}

function getDatasetType(columns) {
  const names = columns.map(normalize);

  const has = (...keys) =>
    keys.some((key) => names.includes(normalize(key)));

  if (
    has(
      "bowler_id",
      "bowler_name",
      "wickets",
      "runs_conceded",
      "legal_balls",
      "dot_balls",
      "economy",
      "bowling_average"
    )
  ) {
    return "Bowling";
  }

  if (
    has(
      "striker_id",
      "striker_name",
      "pressure_runs",
      "balls_faced",
      "strike_rate",
      "batting_average"
    )
  ) {
    return "Batting";
  }

  if (has("revenue", "sales", "profit", "quantity", "product_id")) {
    return "Sales";
  }

  if (has("income", "expense", "balance", "transaction_id")) {
    return "Finance";
  }

  return "General";
}

const metricGroups = [
  {
    type: "Batting",
    priority: [
      "pressure_runs",
      "total_runs",
      "runs",
      "strike_rate",
      "score",
    ],
  },
  {
    type: "Bowling",
    priority: [
      "wickets",
      "dot_balls",
      "economy",
      "runs_conceded",
      "bowling_average",
      "score",
    ],
  },
  {
    type: "Sales",
    priority: [
      "revenue",
      "sales",
      "profit",
      "quantity",
      "amount",
    ],
  },
  {
    type: "Finance",
    priority: [
      "profit",
      "income",
      "revenue",
      "balance",
      "amount",
    ],
  },
  {
    type: "General",
    priority: [
      "score",
      "points",
      "marks",
      "amount",
      "quantity",
    ],
  },
];

// --------------------------------------------------
// AI TABLE CLAIM VERIFICATION
// --------------------------------------------------

function parseMarkdownTable(line) {
  return line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isMarkdownTableSeparator(line) {
  return parseMarkdownTable(line).every((cell) =>
    /^:?-{3,}:?$/.test(cell)
  );
}

function parseNumericValue(value) {
  const cleaned = String(value ?? "")
    .replace(/,/g, "")
    .replace(/%/g, "")
    .replace(/\$/g, "")
    .trim();

  const match = cleaned.match(/-?\d+(?:\.\d+)?/);

  return match ? Number(match[0]) : null;
}

function findSourceColumn(header, columns) {
  const key = normalize(header);

  const aliases = {
    bowler: ["bowler_name"],
    bowlername: ["bowler_name"],
    batter: ["striker_name"],
    battername: ["striker_name"],
    rank: ["rank"],
    score: ["score"],
    wickets: ["wickets"],
    runsconceded: ["runs_conceded"],
    legalballs: ["legal_balls"],
    ballsbowled: ["legal_balls"],
    pressurematches: ["pressure_matches"],
    matches: ["pressure_matches"],
    dotballs: ["dot_balls"],
    economy: ["economy"],
    economyrate: ["economy"],
    pressure: ["pressure_runs"],
    pressureruns: ["pressure_runs"],
    ballsfaced: ["balls_faced"],
    strikerate: ["strike_rate"],
    runs: ["pressure_runs", "runs"],
  };

  const candidates = aliases[key] || [key];

  for (const candidate of candidates) {
    const match = columns.find(
      (column) => normalize(column) === normalize(candidate)
    );

    if (match) return match;
  }

  return null;
}

function auditMarkdownTables(answer, rows, columns, labelColumn) {
  const lines = String(answer || "").split(/\r?\n/);
  const issues = [];
  let tablesChecked = 0;
  let valuesChecked = 0;

  for (let i = 0; i < lines.length - 1; i++) {
    if (
      !lines[i].trim().startsWith("|") ||
      !isMarkdownTableSeparator(lines[i + 1])
    ) {
      continue;
    }

    const headers = parseMarkdownTable(lines[i]);
    i += 2;

    const dataRows = [];

    while (i < lines.length && lines[i].trim().startsWith("|")) {
      if (!isMarkdownTableSeparator(lines[i])) {
        dataRows.push(parseMarkdownTable(lines[i]));
      }
      i++;
    }

    if (!dataRows.length) continue;

    tablesChecked++;

    const nameIndex = headers.findIndex((header) =>
      /(bowler|batter|player|name|performer)/i.test(header)
    );

    if (nameIndex === -1) continue;

    for (const tableRow of dataRows) {
      const personName = tableRow[nameIndex];

      if (!personName) continue;

      const sourceRow = rows.find((row) => {
        if (labelColumn) {
          return (
            String(row[labelColumn] || "").trim().toLowerCase() ===
            personName.trim().toLowerCase()
          );
        }

        return Object.values(row).some(
          (value) =>
            String(value).trim().toLowerCase() ===
            personName.trim().toLowerCase()
        );
      });

      if (!sourceRow) continue;

      headers.forEach((header, columnIndex) => {
        if (columnIndex === nameIndex) return;

        const reportedValue = parseNumericValue(
          tableRow[columnIndex]
        );

        if (reportedValue === null) return;

        const normalizedHeader = normalize(header);

        let expectedValue = null;
        let sourceColumn = findSourceColumn(header, columns);

        // Derived metric: dot-ball percentage.
        if (
          normalizedHeader.includes("dotball") &&
          normalizedHeader.includes("percentage") ||
          normalizedHeader === "dotball%" ||
          normalizedHeader === "dotballpercentage"
        ) {
          const dotsColumn = columns.find(
            (column) => normalize(column) === "dotballs"
          );

          const ballsColumn = columns.find(
            (column) => normalize(column) === "legalballs"
          );

          const dots = Number(sourceRow[dotsColumn]);
          const balls = Number(sourceRow[ballsColumn]);

          if (
            dotsColumn &&
            ballsColumn &&
            Number.isFinite(dots) &&
            Number.isFinite(balls) &&
            balls > 0
          ) {
            expectedValue = (dots / balls) * 100;
          }
        } else if (sourceColumn) {
          expectedValue = Number(sourceRow[sourceColumn]);
        }

        if (
          expectedValue === null ||
          !Number.isFinite(expectedValue)
        ) {
          return;
        }

        valuesChecked++;

        const difference = Math.abs(
          reportedValue - expectedValue
        );

        const tolerance =
          normalizedHeader.includes("percentage") ||
          normalizedHeader.endsWith("%")
            ? 0.06
            : 0.02;

        if (difference > tolerance) {
          issues.push({
            person: personName,
            metric: header,
            reported: reportedValue,
            expected: expectedValue,
            sourceColumn: sourceColumn || "calculated metric",
          });
        }
      });
    }
  }

  return {
    tablesChecked,
    valuesChecked,
    issues,
    status: issues.length
      ? "issues_found"
      : tablesChecked > 0 && valuesChecked > 0
        ? "verified"
        : "not_checked",
  };
}

// --------------------------------------------------
// MARKDOWN FORMATTER
// --------------------------------------------------

function cleanMarkdown(content) {
  let text = String(content || "");

  text = text
    .replace(/\\\|/g, "|")
    .replace(/\\([*_`])/g, "$1")
    .replace(/\\-{3,}/g, "---");

  const lines = text.split(/\r?\n/);
  const cleanedLines = [];

  for (let i = 0; i < lines.length; i++) {
    const current = lines[i].trim();

    if (/^[•●▪]\s*$/.test(current)) {
      let nextIndex = i + 1;

      while (
        nextIndex < lines.length &&
        !lines[nextIndex].trim()
      ) {
        nextIndex++;
      }

      if (nextIndex < lines.length) {
        cleanedLines.push(
          "- " + lines[nextIndex].trim()
        );
        i = nextIndex;
        continue;
      }
    }

    cleanedLines.push(lines[i]);
  }

  return cleanedLines;
}

function isTableRow(line) {
  const text = line.trim();

  return (
    text.startsWith("|") &&
    text.endsWith("|") &&
    text.split("|").length >= 3
  );
}

function AIText({ content }) {
  const lines = cleanMarkdown(content);
  const blocks = [];

  let index = 0;

  while (index < lines.length) {
    const current = lines[index].trim();

    if (!current) {
      index++;
      continue;
    }

    if (/^[-*_]{3,}$/.test(current)) {
      blocks.push({
        type: "divider",
        key: index,
      });

      index++;
      continue;
    }

    if (isTableRow(current)) {
      const tableLines = [];

      while (index < lines.length) {
        const line = lines[index].trim();

        if (isTableRow(line)) {
          tableLines.push(line);
          index++;
          continue;
        }

        if (!line && tableLines.length > 0) {
          let nextIndex = index + 1;

          while (
            nextIndex < lines.length &&
            !lines[nextIndex].trim()
          ) {
            nextIndex++;
          }

          if (
            nextIndex < lines.length &&
            isTableRow(lines[nextIndex])
          ) {
            index = nextIndex;
            continue;
          }
        }

        break;
      }

      const parsedRows = tableLines
        .filter((line) => !isMarkdownTableSeparator(line))
        .map(parseMarkdownTable);

      if (parsedRows.length) {
        blocks.push({
          type: "table",
          rows: parsedRows,
          key: `table-${index}`,
        });
      }

      continue;
    }

    const headingMatch = current.match(/^(#{1,6})\s+(.+)$/);

    if (headingMatch) {
      blocks.push({
        type: "heading",
        level: Math.min(headingMatch[1].length, 4),
        text: headingMatch[2],
        key: index,
      });

      index++;
      continue;
    }

    if (/^[-*+]\s+/.test(current)) {
      const items = [];

      while (
        index < lines.length &&
        /^[-*+]\s+/.test(lines[index].trim())
      ) {
        items.push(
          lines[index].trim().replace(/^[-*+]\s+/, "")
        );
        index++;
      }

      blocks.push({
        type: "unordered-list",
        items,
        key: `ul-${index}`,
      });

      continue;
    }

    if (/^\d+[.)]\s+/.test(current)) {
      const items = [];

      while (
        index < lines.length &&
        /^\d+[.)]\s+/.test(lines[index].trim())
      ) {
        items.push(
          lines[index].trim().replace(/^\d+[.)]\s+/, "")
        );
        index++;
      }

      blocks.push({
        type: "ordered-list",
        items,
        key: `ol-${index}`,
      });

      continue;
    }

    const paragraph = [current];
    index++;

    while (index < lines.length) {
      const next = lines[index].trim();

      if (
        !next ||
        /^#{1,6}\s+/.test(next) ||
        /^[-*+]\s+/.test(next) ||
        /^\d+[.)]\s+/.test(next) ||
        /^[-*_]{3,}$/.test(next) ||
        isTableRow(next)
      ) {
        break;
      }

      paragraph.push(next);
      index++;
    }

    blocks.push({
      type: "paragraph",
      text: paragraph.join(" "),
      key: `paragraph-${index}`,
    });
  }

  return (
    <div className="reports-ai-markdown">
      {blocks.map((block) => {
        if (block.type === "divider") {
          return (
            <hr
              key={block.key}
              className="ai-report-divider"
            />
          );
        }

        if (block.type === "heading") {
          const Heading = `h${block.level}`;

          return (
            <Heading
              key={block.key}
              className={`ai-report-heading ai-report-heading-${block.level}`}
            >
              {formatInline(block.text)}
            </Heading>
          );
        }

        if (block.type === "paragraph") {
          return (
            <p key={block.key} className="ai-report-paragraph">
              {formatInline(block.text)}
            </p>
          );
        }

        if (block.type === "unordered-list") {
          return (
            <ul key={block.key} className="ai-report-list">
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>{formatInline(item)}</li>
              ))}
            </ul>
          );
        }

        if (block.type === "ordered-list") {
          return (
            <ol key={block.key} className="ai-report-list">
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>{formatInline(item)}</li>
              ))}
            </ol>
          );
        }

        if (block.type === "table") {
          const headers = block.rows[0] || [];
          const bodyRows = block.rows.slice(1);

          return (
            <div
              className="ai-report-table-wrapper"
              key={block.key}
            >
              <table className="ai-report-table">
                <thead>
                  <tr>
                    {headers.map((cell, cellIndex) => (
                      <th key={cellIndex}>
                        {formatInline(cell)}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {bodyRows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {headers.map((_, cellIndex) => (
                        <td key={cellIndex}>
                          {formatInline(row[cellIndex] || "")}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        return null;
      })}
    </div>
  );
}

function formatInline(text) {
  const parts = String(text || "").split(
    /(\*\*.*?\*\*|__.*?__|`.*?`|\*[^*]+\*|_[^_]+_)/g
  );

  return parts.map((part, index) => {
    if (
      (part.startsWith("**") && part.endsWith("**")) ||
      (part.startsWith("__") && part.endsWith("__"))
    ) {
      return (
        <strong key={index}>{part.slice(2, -2)}</strong>
      );
    }

    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={index}>{part.slice(1, -1)}</code>
      );
    }

    if (
      (part.startsWith("*") && part.endsWith("*")) ||
      (part.startsWith("_") && part.endsWith("_"))
    ) {
      return (
        <em key={index}>{part.slice(1, -1)}</em>
      );
    }

    return part;
  });
}

// --------------------------------------------------
// REPORTS COMPONENT
// --------------------------------------------------

export default function Reports({
  dataset,
  rowCount,
  columnCount,
  onExplore,
  onAskAI,
}) {
  const rows = Array.isArray(dataset?.data) ? dataset.data : [];

  const [aiAnalysis, setAiAnalysis] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [verification, setVerification] = useState(null);
  const [claimAudit, setClaimAudit] = useState(null);

  // --------------------------------------------------
  // COLUMN DETECTION
  // --------------------------------------------------

  const columns = useMemo(() => {
    if (Array.isArray(dataset?.column_names)) {
      return dataset.column_names;
    }

    if (Array.isArray(dataset?.columns)) {
      return dataset.columns;
    }

    return rows.length ? Object.keys(rows[0]) : [];
  }, [dataset, rows]);

  const numericColumns = useMemo(() => {
    return columns.filter((column) => {
      const values = rows
        .map((row) => row[column])
        .filter(
          (value) =>
            value !== null &&
            value !== undefined &&
            value !== ""
        );

      return (
        values.length > 0 &&
        values.every((value) => Number.isFinite(Number(value)))
      );
    });
  }, [columns, rows]);

  const datasetType = useMemo(
    () => getDatasetType(columns),
    [columns]
  );

  // --------------------------------------------------
  // NAME COLUMN
  // --------------------------------------------------

  const labelColumn = useMemo(() => {
    const preferredNames = [
      "bowler_name",
      "striker_name",
      "player_name",
      "batter_name",
      "name",
      "team_name",
      "product_name",
      "customer_name",
      "title",
    ];

    for (const preferred of preferredNames) {
      const match = columns.find(
        (column) => normalize(column) === normalize(preferred)
      );

      if (match && !isIdColumn(match)) return match;
    }

    return (
      columns.find((column) => {
        if (
          isIdColumn(column) ||
          numericColumns.includes(column)
        ) {
          return false;
        }

        return /(name|player|batter|bowler|team|category|product|customer|title)/i.test(
          column
        );
      }) || null
    );
  }, [columns, numericColumns]);

  function getRowLabel(row, index = 0) {
    const preferredFields = [
      "bowler_name",
      "striker_name",
      "player_name",
      "batter_name",
      "name",
      "team_name",
      "product_name",
      "customer_name",
      "title",
    ];

    const rowKeys = Object.keys(row || {});

    for (const preferred of preferredFields) {
      const actualKey = rowKeys.find(
        (key) => normalize(key) === normalize(preferred)
      );

      if (!actualKey) continue;

      const value = row[actualKey];

      if (
        value !== null &&
        value !== undefined &&
        String(value).trim() !== "" &&
        !Number.isFinite(Number(value))
      ) {
        return String(value);
      }
    }

    if (labelColumn) {
      const value = row[labelColumn];

      if (
        value !== null &&
        value !== undefined &&
        String(value).trim() !== ""
      ) {
        return String(value);
      }
    }

    const idColumn =
      datasetType === "Bowling"
        ? columns.find(
            (column) => normalize(column) === "bowlerid"
          )
        : datasetType === "Batting"
          ? columns.find(
              (column) => normalize(column) === "strikerid"
            )
          : columns.find(isIdColumn);

    if (idColumn && row[idColumn] !== undefined) {
      const prefix =
        datasetType === "Bowling"
          ? "Bowler"
          : datasetType === "Batting"
            ? "Batter"
            : "Record";

      return `${prefix} ${row[idColumn]}`;
    }

    return `Record ${index + 1}`;
  }

  // --------------------------------------------------
  // PERFORMANCE COLUMNS
  // --------------------------------------------------

  const performanceColumns = useMemo(() => {
    return numericColumns.filter((column) => {
      const key = normalize(column);

      return (
        !isIdColumn(column) &&
        !["rank", "ranking", "position", "index"].includes(key)
      );
    });
  }, [numericColumns]);

  // --------------------------------------------------
  // PRIMARY METRIC
  // --------------------------------------------------

  const primaryMetric = useMemo(() => {
    const group =
      metricGroups.find((item) => item.type === datasetType) ||
      metricGroups.find((item) => item.type === "General");

    for (const metric of group.priority) {
      const match = columns.find(
        (column) => normalize(column) === normalize(metric)
      );

      if (match && performanceColumns.includes(match)) {
        return match;
      }
    }

    return performanceColumns[0] || null;
  }, [columns, datasetType, performanceColumns]);

  // --------------------------------------------------
  // NUMERIC SUMMARY
  // --------------------------------------------------

  const summary = useMemo(() => {
    return performanceColumns.map((column) => {
      const values = rows
        .map((row) => Number(row[column]))
        .filter(Number.isFinite);

      const total = values.reduce((sum, value) => sum + value, 0);

      return {
        column,
        total,
        average: values.length ? total / values.length : 0,
        maximum: values.length ? Math.max(...values) : 0,
        minimum: values.length ? Math.min(...values) : 0,
      };
    });
  }, [performanceColumns, rows]);

  // --------------------------------------------------
  // SORTED DATA
  // --------------------------------------------------

  const sortedRows = useMemo(() => {
    if (!primaryMetric) return [];

    return [...rows]
      .filter((row) =>
        Number.isFinite(Number(row[primaryMetric]))
      )
      .sort((a, b) =>
        isLowerBetter(primaryMetric)
          ? Number(a[primaryMetric]) - Number(b[primaryMetric])
          : Number(b[primaryMetric]) - Number(a[primaryMetric])
      );
  }, [rows, primaryMetric]);

  // --------------------------------------------------
  // CHART DATA
  // --------------------------------------------------

  const chartData = useMemo(() => {
    return sortedRows.slice(0, 10).map((row, index) => ({
      name: getRowLabel(row, index),
      value: Number(row[primaryMetric]),
    }));
  }, [sortedRows, primaryMetric, labelColumn, datasetType, columns]);

  // --------------------------------------------------
  // TOP PERFORMERS
  // --------------------------------------------------

  const topPerformers = useMemo(() => {
    return sortedRows.slice(0, 3).map((row, index) => ({
      rank: index + 1,
      name: getRowLabel(row, index),
      value: Number(row[primaryMetric]),
    }));
  }, [sortedRows, primaryMetric, labelColumn, datasetType, columns]);

  // --------------------------------------------------
  // AUTOMATIC INSIGHTS
  // --------------------------------------------------

  const insights = useMemo(() => {
    if (!rows.length) return [];

    const findings = [];

    findings.push(
      `Your ${datasetType.toLowerCase()} dataset contains ${rows.length.toLocaleString()} records across ${columns.length} columns.`
    );

    const rankColumn = numericColumns.find((column) =>
      ["rank", "ranking", "position"].includes(normalize(column))
    );

    if (rankColumn) {
      const rankedRows = rows
        .filter((row) =>
          Number.isFinite(Number(row[rankColumn]))
        )
        .sort(
          (a, b) => Number(a[rankColumn]) - Number(b[rankColumn])
        );

      if (rankedRows.length) {
        findings.push(
          `Original dataset rank: ${rankColumn} ${rankedRows[0][rankColumn]} (${getRowLabel(rankedRows[0])}).`
        );

        const worst = rankedRows[rankedRows.length - 1];

        findings.push(
          `Last original dataset rank: ${rankColumn} ${worst[rankColumn]} (${getRowLabel(worst, rankedRows.length - 1)}).`
        );
      }
    }

    if (primaryMetric && sortedRows.length) {
      const values = sortedRows.map((row) =>
        Number(row[primaryMetric])
      );

      const total = values.reduce((sum, value) => sum + value, 0);
      const average = total / values.length;

      const bestRow = sortedRows[0];
      const worstRow = sortedRows[sortedRows.length - 1];

      const lowerBetter = isLowerBetter(primaryMetric);

      findings.push(
        `${lowerBetter ? "Best" : "Highest"} ${primaryMetric}: ${formatNumber(bestRow[primaryMetric])} (${getRowLabel(bestRow)}).`
      );

      findings.push(
        `Average ${primaryMetric}: ${formatNumber(average)}.`
      );

      findings.push(
        `${lowerBetter ? "Highest" : "Lowest"} ${primaryMetric}: ${formatNumber(worstRow[primaryMetric])} (${getRowLabel(worstRow, rows.length - 1)}).`
      );

      findings.push(
        `Total ${primaryMetric} across the dataset: ${formatNumber(total)}.`
      );
    } else {
      findings.push(
        "No suitable numeric performance metric was detected."
      );
    }

    if (datasetType === "Bowling") {
      const wicketsColumn = columns.find(
        (column) => normalize(column) === "wickets"
      );

      if (wicketsColumn && findings.length < 8) {
        const best = rows.reduce((a, b) =>
          Number(a[wicketsColumn]) > Number(b[wicketsColumn]) ? a : b
        );

        findings.push(
          `Most wickets: ${formatNumber(best[wicketsColumn])} (${getRowLabel(best)}).`
        );
      }

      const economyColumn = columns.find(
        (column) => normalize(column) === "economy"
      );

      if (economyColumn && findings.length < 8) {
        const valid = rows.filter((row) =>
          Number.isFinite(Number(row[economyColumn]))
        );

        if (valid.length) {
          const best = valid.reduce((a, b) =>
            Number(a[economyColumn]) < Number(b[economyColumn])
              ? a
              : b
          );

          findings.push(
            `Best economy rate: ${formatNumber(best[economyColumn])} (${getRowLabel(best)}).`
          );
        }
      }
    }

    if (datasetType === "Batting") {
      const strikeRateColumn = columns.find(
        (column) => normalize(column) === "strikerate"
      );

      if (strikeRateColumn && findings.length < 8) {
        const valid = rows.filter((row) =>
          Number.isFinite(Number(row[strikeRateColumn]))
        );

        if (valid.length) {
          const best = valid.reduce((a, b) =>
            Number(a[strikeRateColumn]) >
            Number(b[strikeRateColumn])
              ? a
              : b
          );

          findings.push(
            `Highest strike rate: ${formatNumber(best[strikeRateColumn])} (${getRowLabel(best)}).`
          );
        }
      }
    }

    return findings.slice(0, 8);
  }, [
    rows,
    columns,
    numericColumns,
    primaryMetric,
    sortedRows,
    labelColumn,
    datasetType,
  ]);

  // --------------------------------------------------
  // GEMINI REPORT GENERATION
  // --------------------------------------------------

  async function generateAIAnalysis() {
    if (!dataset?.id && !dataset?.dataset_id) {
      setAiError(
        "Dataset ID is missing. Please reload the dataset and try again."
      );
      return;
    }

    setAiLoading(true);
    setAiError("");
    setAiAnalysis("");
    setVerification(null);
    setClaimAudit(null);

    const datasetId = dataset.id || dataset.dataset_id;

    const prompt = `
You are InsightIQ, an expert data analyst.

Analyse the currently selected ${datasetType} dataset in detail.

Dataset filename: ${dataset.filename || "Uploaded dataset"}
Number of records: ${rows.length}
Columns: ${columns.join(", ")}

Automatically calculated findings:
${insights.map((item) => `- ${item}`).join("\n")}

Top performers:
${topPerformers
  .map(
    (item) =>
      `- ${item.name}: ${primaryMetric} = ${item.value}`
  )
  .join("\n")}

Numeric summary:
${summary
  .map(
    (item) =>
      `- ${item.column}: average ${formatNumber(item.average)}, maximum ${formatNumber(item.maximum)}, minimum ${formatNumber(item.minimum)}, total ${formatNumber(item.total)}`
  )
  .join("\n")}

Write a professional analytical report using these sections:

## Executive Summary
Explain the overall performance of this dataset.

## Top Performer Analysis
Explain why the leading records stand out using the available columns.

## Comparative Analysis
Compare the leading performers and explain meaningful differences. Include a Markdown table when useful. Ensure every value is placed under the correct column.

## Patterns and Observations
Identify trends, relationships, unusual values, or noteworthy observations supported by the dataset.

## Areas to Improve
Identify potential weaknesses or areas worth investigating. Do not make unsupported assumptions.

## Final Conclusion
Give a concise, useful conclusion.

IMPORTANT RULES:
- Use actual dataset values and names.
- Never place a runs-conceded value in the wickets column or vice versa.
- Check every table value against the corresponding dataset column.
- Do not invent statistics, events, causes, or player information.
- Clearly distinguish correlation from causation.
- If a conclusion cannot be established from the available columns, say so.
- Use simple, professional language.
- Explain what the numbers mean, not just repeat them.
- Do not claim that a player is consistent across matches unless match-level data supports it.
- Format the answer with Markdown headings and bullet points.
`;

    try {
      const response = await fetch(`${API_URL}/api/ai/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          dataset_id: datasetId,
          message: prompt,
          history: [],
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.detail ||
          result.error ||
          "Gemini could not generate the report."
        );
      }

      const answer = result.answer || result.response;

      if (!answer) {
        throw new Error("Gemini returned an empty analysis.");
      }

      setAiAnalysis(answer);

      // Store independent backend verification.
      setVerification(result.verification || null);

      // Compare Gemini's Markdown tables against original rows.
      const audit = auditMarkdownTables(
        answer,
        rows,
        columns,
        labelColumn
      );

      setClaimAudit(audit);

    } catch (error) {
      setAiError(error.message || "Unable to generate AI analysis.");
    } finally {
      setAiLoading(false);
    }
  }

  // --------------------------------------------------
  // EXPORT CSV
  // --------------------------------------------------

  function exportCSV() {
    if (!rows.length) return;

    const escapeCSV = (value) => {
      const text = String(value ?? "");

      if (/[",\n\r]/.test(text)) {
        return `"${text.replace(/"/g, '""')}"`;
      }

      return text;
    };

    const csvContent = [
      columns.map(escapeCSV).join(","),
      ...rows.map((row) =>
        columns.map((column) => escapeCSV(row[column])).join(",")
      ),
    ].join("\n");

    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    const filename = (dataset?.filename || "insightiq-report")
      .replace(/\.[^/.]+$/, "");

    link.href = url;
    link.download = `${filename}-report.csv`;
    link.click();

    URL.revokeObjectURL(url);
  }

  // --------------------------------------------------
  // EXPORT PDF
  // --------------------------------------------------

  function exportPDF() {
    window.print();
  }

  // --------------------------------------------------
  // EMPTY STATE
  // --------------------------------------------------

  if (!dataset || !rows.length) {
    return (
      <section className="page-content">
        <div className="page-heading">
          <div>
            <span className="eyebrow">ANALYTICS OUTPUT</span>
            <h1>Reports</h1>
            <p>Generate a report from your uploaded dataset.</p>
          </div>
        </div>

        <div className="reports-empty">
          <div className="reports-empty-icon">
            <FileText size={30} />
          </div>

          <h2>No dataset available</h2>

          <p>
            Upload and select a dataset first to generate your analytics report.
          </p>

          <button className="primary-button" onClick={onExplore}>
            <Database size={17} />
            Open Data Explorer
          </button>
        </div>
      </section>
    );
  }

  // --------------------------------------------------
  // REPORT UI
  // --------------------------------------------------

  return (
    <section className="page-content reports-page">

      <div className="page-heading reports-heading">
        <div>
          <span className="eyebrow">INSIGHTIQ ANALYTICS</span>
          <h1>Analytics Report</h1>

          <p>
            Automatically generated insights from{" "}
            <strong>{dataset.filename || "your dataset"}</strong>
          </p>
        </div>

        <div className="reports-actions">
          <button className="secondary-button" onClick={exportCSV}>
            <Download size={17} />
            Export CSV
          </button>

          <button className="primary-button" onClick={exportPDF}>
            <Printer size={17} />
            Save PDF
          </button>
        </div>
      </div>

      {/* SUMMARY CARDS */}

      <div className="reports-summary-grid">

        <div className="reports-stat-card">
          <div className="reports-stat-icon purple">
            <Database size={19} />
          </div>
          <span>Total records</span>
          <strong>
            {Number(rowCount || rows.length).toLocaleString()}
          </strong>
          <small>Rows analysed</small>
        </div>

        <div className="reports-stat-card">
          <div className="reports-stat-icon blue">
            <Hash size={19} />
          </div>
          <span>Total columns</span>
          <strong>
            {Number(columnCount || columns.length).toLocaleString()}
          </strong>
          <small>Data fields</small>
        </div>

        <div className="reports-stat-card">
          <div className="reports-stat-icon green">
            <BarChart3 size={19} />
          </div>
          <span>Numeric fields</span>
          <strong>{performanceColumns.length}</strong>
          <small>Available for analysis</small>
        </div>

        <div className="reports-stat-card">
          <div className="reports-stat-icon orange">
            <TrendingUp size={19} />
          </div>
          <span>Insights found</span>
          <strong>{insights.length}</strong>
          <small>Automatic findings</small>
        </div>

      </div>

      {/* CHART AND INSIGHTS */}

      <div className="reports-content-grid">

        <div className="panel reports-chart-panel">

          <div className="panel-heading">
            <div>
              <h3>{datasetType} performance overview</h3>
              <p>
                {primaryMetric
                  ? `Top ${chartData.length} records by ${primaryMetric}`
                  : "Numeric data visualization"}
              </p>
            </div>

            <span className="panel-tag">ANALYTICS</span>
          </div>

          {chartData.length ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart
                data={chartData}
                margin={{ bottom: 30 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="rgba(150,150,180,0.15)"
                />

                <XAxis
                  dataKey="name"
                  interval={0}
                  angle={-25}
                  textAnchor="end"
                  height={65}
                  tick={{ fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />

                <YAxis
                  tick={{ fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />

                <Tooltip
                  formatter={(value) => formatNumber(value)}
                />

                <Bar
                  dataKey="value"
                  name={primaryMetric}
                  fill="#8b7cff"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="reports-no-chart">
              <BarChart3 size={28} />
              <span>No suitable numeric data available for charting.</span>
            </div>
          )}

        </div>

        <div className="panel reports-insights-panel">

          <div className="panel-heading">
            <div>
              <h3>Key insights</h3>
              <p>Automatically discovered findings</p>
            </div>

            <Sparkles size={19} />
          </div>

          <div className="reports-insights-list">
            {insights.map((insight, index) => (
              <div className="reports-insight-item" key={index}>
                <div className="reports-insight-number">
                  {String(index + 1).padStart(2, "0")}
                </div>
                <p>{insight}</p>
              </div>
            ))}
          </div>

          <button
            className="reports-ai-button"
            onClick={onAskAI}
          >
            <Sparkles size={16} />
            Explore insights with Gemini
          </button>

        </div>

      </div>

      {/* GEMINI AI ANALYSIS */}

      <div className="panel reports-ai-analysis">

        <div className="panel-heading">
          <div>
            <span className="eyebrow">POWERED BY GEMINI</span>
            <h3>Deep AI Analysis</h3>
            <p>
              Go beyond statistics. Understand the patterns and meaning
              behind your data.
            </p>
          </div>

          <div className="reports-ai-icon">
            <BrainCircuit size={24} />
          </div>
        </div>

        <div className="reports-ai-intro">
          <div>
            <strong>AI Data Analyst</strong>
            <p>
              Gemini will examine your selected dataset and prepare a
              detailed report with explanations, comparisons, patterns,
              and conclusions.
            </p>
          </div>

          <button
            className="primary-button"
            onClick={generateAIAnalysis}
            disabled={aiLoading}
          >
            {aiLoading ? (
              <>
                <LoaderCircle className="spin" size={17} />
                Analysing dataset...
              </>
            ) : aiAnalysis ? (
              <>
                <RefreshCw size={17} />
                Regenerate analysis
              </>
            ) : (
              <>
                <Sparkles size={17} />
                Generate AI analysis
              </>
            )}
          </button>
        </div>

        {aiError && (
          <div className="reports-ai-error">
            <AlertCircle size={18} />
            <span>{aiError}</span>
          </div>
        )}

        {aiLoading && (
          <div className="reports-ai-loading">
            <div className="reports-ai-loading-icon">
              <BrainCircuit size={26} />
            </div>

            <strong>Gemini is analysing your dataset</strong>
            <p>
              Examining performance, comparing records, and discovering
              meaningful patterns...
            </p>

            <div className="reports-ai-loading-bar">
              <span></span>
            </div>
          </div>
        )}

        {aiAnalysis && !aiLoading && (
          <>
            {/* DATA VERIFICATION PANEL */}

            <div className="reports-verification-panel">
              <div className="reports-verification-heading">
                <div className="reports-verification-title">
                  <ShieldCheck size={21} />
                  <div>
                    <h3>Data Accuracy & Verification</h3>
                    <p>
                      Independent calculations performed by the InsightIQ
                      Python verification engine.
                    </p>
                  </div>
                </div>

                {verification ? (
                  <span
                    className={`reports-verification-badge ${verification.status}`}
                  >
                    {verification.status === "verified" ? (
                      <CheckCircle2 size={15} />
                    ) : (
                      <ShieldAlert size={15} />
                    )}
                    {verification.status.replace(/_/g, " ")}
                  </span>
                ) : (
                  <span className="reports-verification-badge unavailable">
                    <AlertCircle size={15} />
                    Not available
                  </span>
                )}
              </div>

              {!verification ? (
                <div className="reports-verification-notice">
                  <AlertCircle size={18} />
                  <span>
                    The backend did not return verification data. Check that
                    the updated backend file is running and that the API
                    response contains a verification object.
                  </span>
                </div>
              ) : (
                <>
                  <p className="reports-verification-message">
                    {verification.message}
                  </p>

                  <div className="reports-verification-stats">
                    <div>
                      <span>Records checked</span>
                      <strong>
                        {formatNumber(verification.valid_records ?? 0, 0)}
                      </strong>
                    </div>

                    <div>
                      <span>Columns</span>
                      <strong>
                        {formatNumber(verification.total_columns ?? 0, 0)}
                      </strong>
                    </div>

                    <div>
                      <span>Calculation checks</span>
                      <strong>
                        {verification.checks?.length || 0}
                      </strong>
                    </div>

                    <div>
                      <span>Warnings</span>
                      <strong>
                        {verification.warnings?.length || 0}
                      </strong>
                    </div>
                  </div>

                  {verification.metrics?.length > 0 && (
                    <>
                      <h4 className="reports-verification-subtitle">
                        Independently verified metrics
                      </h4>

                      <div className="reports-verified-metrics">
                        {verification.metrics.map((metric, index) => (
                          <div
                            className="reports-verified-metric"
                            key={`${metric.label}-${index}`}
                          >
                            <span>{metric.label}</span>
                            <strong>
                              {typeof metric.value === "number"
                                ? formatNumber(metric.value)
                                : metric.value}
                            </strong>
                            <small>{metric.unit}</small>
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {verification.checks?.length > 0 && (
                    <>
                      <h4 className="reports-verification-subtitle">
                        Calculation checks
                      </h4>

                      <div className="reports-verification-checks">
                        {verification.checks.map((check, index) => (
                          <div
                            className="reports-verification-check"
                            key={`${check.name}-${index}`}
                          >
                            <div className="reports-check-icon">
                              {check.status === "verified" ? (
                                <CheckCircle2 size={17} />
                              ) : (
                                <AlertCircle size={17} />
                              )}
                            </div>

                            <div className="reports-check-content">
                              <strong>{check.name}</strong>
                              <p>{check.description}</p>
                            </div>

                            <span
                              className={`reports-check-status ${check.status}`}
                            >
                              {check.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {verification.warnings?.length > 0 && (
                    <div className="reports-verification-warnings">
                      <h4>
                        <AlertCircle size={17} />
                        Warnings to review
                      </h4>

                      <ul>
                        {verification.warnings.map((warning, index) => (
                          <li key={index}>{warning}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {verification.limitations?.length > 0 && (
                    <div className="reports-verification-limitations">
                      <h4>
                        <Info size={17} />
                        Verification limitations
                      </h4>

                      <ul>
                        {verification.limitations.map((limitation, index) => (
                          <li key={index}>{limitation}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}

              {/* AI TABLE CLAIM AUDIT */}

              <div className="reports-claim-audit">
                <div className="reports-claim-audit-heading">
                  <div>
                    <h4>
                      <ShieldCheck size={17} />
                      AI Table Claim Cross-check
                    </h4>
                    <p>
                      Comparing numeric values in Gemini's Markdown tables
                      with the original dataset.
                    </p>
                  </div>

                  {claimAudit && (
                    <span
                      className={`reports-verification-badge ${claimAudit.status}`}
                    >
                      {claimAudit.status === "issues_found"
                        ? "Mismatch found"
                        : claimAudit.status === "verified"
                          ? "Values match"
                          : "Not checked"}
                    </span>
                  )}
                </div>

                {claimAudit && (
                  <>
                    <div className="reports-claim-audit-summary">
                      <span>
                        Tables checked:{" "}
                        <strong>{claimAudit.tablesChecked}</strong>
                      </span>

                      <span>
                        Values checked:{" "}
                        <strong>{claimAudit.valuesChecked}</strong>
                      </span>

                      <span>
                        Mismatches:{" "}
                        <strong>{claimAudit.issues.length}</strong>
                      </span>
                    </div>

                    {claimAudit.issues.length > 0 ? (
                      <div className="reports-claim-issues">
                        {claimAudit.issues.map((issue, index) => (
                          <div
                            className="reports-claim-issue"
                            key={index}
                          >
                            <AlertCircle size={18} />

                            <div>
                              <strong>
                                {issue.person} — {issue.metric}
                              </strong>

                              <p>
                                Gemini reported{" "}
                                <b>{formatNumber(issue.reported)}</b>,
                                but the dataset contains{" "}
                                <b>{formatNumber(issue.expected)}</b>.
                              </p>

                              <small>
                                Source column: {issue.sourceColumn}
                              </small>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : claimAudit.status === "verified" ? (
                      <div className="reports-claim-success">
                        <CheckCircle2 size={17} />
                        All mapped numeric values in the checked tables
                        match the corresponding source records.
                      </div>
                    ) : (
                      <div className="reports-verification-notice">
                        <Info size={17} />
                        No comparable Markdown table values were found.
                        There is not enough table data to perform this check.
                      </div>
                    )}
                  </>
                )}

                <p className="reports-claim-audit-footnote">
                  This cross-check currently examines supported numeric
                  columns in Markdown tables. It does not verify every
                  number in paragraphs, explanations, or unsupported
                  derived metrics.
                </p>
              </div>
            </div>

            {/* GEMINI REPORT */}

            <div className="reports-ai-result">
              <div className="reports-ai-result-heading">
                <CheckCircle2 size={18} />
                <strong>Analysis generated successfully</strong>
              </div>

              <div className="reports-ai-result-content">
                <AIText content={aiAnalysis} />
              </div>
            </div>
          </>
        )}

        {!aiAnalysis && !aiLoading && !aiError && (
          <div className="reports-ai-placeholder">
            <Sparkles size={22} />
            <span>
              Your detailed AI-generated report and verification results
              will appear here.
            </span>
          </div>
        )}

      </div>

      {/* TOP PERFORMERS */}

      <div className="panel reports-table-panel">

        <div className="panel-heading">
          <div>
            <h3>Top performers</h3>
            <p>
              Best records based on{" "}
              {primaryMetric || "the selected metric"}
            </p>
          </div>

          <Trophy size={19} />
        </div>

        {topPerformers.length ? (
          <div className="reports-table-wrapper">
            <table className="reports-table">
              <thead>
                <tr>
                  <th>Position</th>
                  <th>Name</th>
                  <th>{primaryMetric}</th>
                </tr>
              </thead>

              <tbody>
                {topPerformers.map((item) => (
                  <tr key={item.rank}>
                    <td>#{item.rank}</td>
                    <td>{item.name}</td>
                    <td>{formatNumber(item.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="reports-no-chart">
            No performers to display.
          </div>
        )}

      </div>

      {/* NUMERIC SUMMARY */}

      <div className="panel reports-table-panel">

        <div className="panel-heading">
          <div>
            <h3>Numeric summary</h3>
            <p>
              Statistical overview of performance columns (IDs excluded)
            </p>
          </div>
        </div>

        {summary.length ? (
          <div className="reports-table-wrapper">
            <table className="reports-table">
              <thead>
                <tr>
                  <th>Column</th>
                  <th>Average</th>
                  <th>Maximum</th>
                  <th>Minimum</th>
                  <th>Total</th>
                </tr>
              </thead>

              <tbody>
                {summary.map((item) => (
                  <tr key={item.column}>
                    <td>{item.column}</td>
                    <td>{formatNumber(item.average)}</td>
                    <td>{formatNumber(item.maximum)}</td>
                    <td>{formatNumber(item.minimum)}</td>
                    <td>{formatNumber(item.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="reports-no-chart">
            No numeric columns were found in this dataset.
          </div>
        )}

      </div>

    </section>
  );
}
