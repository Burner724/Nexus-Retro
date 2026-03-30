import { joinLines, truncateText, uniqueBy } from "./utils.js";
import { storePublicKnowledgeEntries } from "./memory.js";

function normalizeQuery(task) {
  return truncateText(String(task || "").replace(/\s+/g, " ").trim(), 120);
}

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "HelixAI/0.1 (+local public knowledge sync)"
    }
  });

  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }

  return response.json();
}

async function fetchWikipediaExtract(title) {
  const url =
    "https://en.wikipedia.org/w/api.php?action=query" +
    `&format=json&prop=extracts&exintro=1&explaintext=1&redirects=1&titles=${encodeURIComponent(title)}`;
  const data = await fetchJson(url);
  const pages = data.query?.pages || {};
  const page = Object.values(pages)[0];
  return truncateText(page?.extract || "No summary available.", 320);
}

async function searchWikimedia(query, maxEntries) {
  const url =
    "https://en.wikipedia.org/w/api.php?action=query" +
    `&format=json&list=search&utf8=1&srlimit=${maxEntries}&srsearch=${encodeURIComponent(query)}`;
  const data = await fetchJson(url);
  const results = data.query?.search || [];

  const entries = [];
  for (const result of results.slice(0, maxEntries)) {
    const title = result.title;
    const summary = await fetchWikipediaExtract(title);
    entries.push({
      source: "Wikimedia",
      externalId: title,
      title,
      summary,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s+/g, "_"))}`
    });
  }

  return entries;
}

async function searchOpenLibrary(query, maxEntries) {
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=${maxEntries}`;
  const data = await fetchJson(url);
  const docs = data.docs || [];

  return docs.slice(0, maxEntries).map((doc) => {
    const author = doc.author_name?.[0] || "Unknown author";
    const year = doc.first_publish_year ? `First published ${doc.first_publish_year}.` : "";
    const subjects = doc.subject?.slice(0, 3).join(", ");

    return {
      source: "Open Library",
      externalId: doc.key || `${doc.title}-${author}`,
      title: truncateText(doc.title || "Untitled", 140),
      summary: truncateText(
        `${author}. ${year} ${subjects ? `Subjects: ${subjects}.` : ""}`.trim(),
        320
      ),
      url: doc.key ? `https://openlibrary.org${doc.key}` : "https://openlibrary.org/"
    };
  });
}

async function searchCrossref(query, maxEntries) {
  const url =
    `https://api.crossref.org/works?rows=${maxEntries}&sort=relevance&order=desc` +
    `&query.bibliographic=${encodeURIComponent(query)}`;
  const data = await fetchJson(url);
  const items = data.message?.items || [];

  return items.slice(0, maxEntries).map((item) => {
    const title = item.title?.[0] || "Untitled work";
    const author = item.author?.[0]
      ? `${item.author[0].given || ""} ${item.author[0].family || ""}`.trim()
      : "Unknown author";
    const journal = item["container-title"]?.[0] || "";
    const year = item.issued?.["date-parts"]?.[0]?.[0];
    const doi = item.DOI ? `DOI ${item.DOI}.` : "";
    const published = year ? `Published ${year}.` : "";

    return {
      source: "Crossref",
      externalId: item.DOI || item.URL || title,
      title: truncateText(title, 160),
      summary: truncateText(
        `${author}. ${journal ? `${journal}. ` : ""}${published} ${doi}`.trim(),
        320
      ),
      url: item.URL || `https://doi.org/${item.DOI}`
    };
  });
}

export function renderKnowledgeBrief(entries, maxEntries = 4) {
  if (!entries.length) {
    return "";
  }

  return joinLines(
    entries.slice(0, maxEntries).map(
      (entry, index) =>
        `${index + 1}. [${entry.source}] ${entry.title}: ${truncateText(entry.summary, 180)} (${entry.url})`
    )
  );
}

export async function syncPublicKnowledge({ task, config }) {
  const settings = config.publicKnowledge || {};
  if (settings.enabled === false) {
    return {
      query: "",
      entries: [],
      brief: "",
      errors: []
    };
  }

  const query = normalizeQuery(task);
  if (!query) {
    return {
      query: "",
      entries: [],
      brief: "",
      errors: []
    };
  }

  const maxEntries = settings.maxEntriesPerSource ?? 2;
  const sourceConfig = settings.sources || {};
  const lookups = [];

  if (sourceConfig.wikimedia?.enabled !== false) {
    lookups.push({ source: "Wikimedia", run: () => searchWikimedia(query, maxEntries) });
  }

  if (sourceConfig.openLibrary?.enabled !== false) {
    lookups.push({ source: "Open Library", run: () => searchOpenLibrary(query, maxEntries) });
  }

  if (sourceConfig.crossref?.enabled !== false) {
    lookups.push({ source: "Crossref", run: () => searchCrossref(query, maxEntries) });
  }

  const settled = await Promise.allSettled(lookups.map((lookup) => lookup.run()));
  const entries = [];
  const errors = [];

  settled.forEach((result, index) => {
    if (result.status === "fulfilled") {
      entries.push(...result.value);
      return;
    }

    errors.push(`${lookups[index].source}: ${result.reason?.message || "sync failed"}`);
  });

  const uniqueEntries = uniqueBy(entries, (entry) => `${entry.source}:${entry.externalId}`);
  if (uniqueEntries.length) {
    storePublicKnowledgeEntries(config, query, uniqueEntries);
  }

  return {
    query,
    entries: uniqueEntries,
    brief: renderKnowledgeBrief(uniqueEntries, settings.promptEntries ?? 4),
    errors
  };
}
