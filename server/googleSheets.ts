import axios from "axios";

const SHEET_ID = process.env.GOOGLE_SHEET_ID;

export const TABS = {
  organizations: "Organizations",
  profiles: "Profiles",
  privateData: "PrivateData",
  renewals: "Renewals",
} as const;

interface SheetRow {
  [key: string]: string;
}

/**
 * Fetches all rows from a Google Sheet tab.
 * Uses the gviz (Google Visualization) endpoint which works with public sheets.
 */
async function fetchTab(tab: string): Promise<SheetRow[]> {
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(tab)}`;
  const response = await axios.get(url, { timeout: 15000 });
  const text = response.data as string;

  // Parse the JSONP response: google.visualization.Query.setResponse({...})
  const jsonStart = text.indexOf("(");
  const jsonEnd = text.lastIndexOf(")");
  if (jsonStart === -1 || jsonEnd === -1) {
    throw new Error(`Invalid response format for tab: ${tab}`);
  }
  const jsonStr = text.substring(jsonStart + 1, jsonEnd);
  const parsed = JSON.parse(jsonStr);

  // Check for errors
  if (parsed.status === "error") {
    throw new Error(`Google Sheets error: ${parsed.errors?.[0]?.reason || "Unknown"}`);
  }

  const cols = (parsed.table.cols || []).map((c: any) => String(c.label || ""));
  const rows: SheetRow[] = (parsed.table.rows || []).map((row: any) => {
    const obj: SheetRow = {};
    (row.c || []).forEach((cell: any, i: number) => {
      if (cols[i]) {
        obj[cols[i]] = cell?.v != null ? String(cell.v) : "";
      }
    });
    return obj;
  });

  return rows;
}

export async function getOrganizations(): Promise<SheetRow[]> {
  return fetchTab(TABS.organizations);
}

export async function getProfiles(): Promise<SheetRow[]> {
  return fetchTab(TABS.profiles);
}

export async function getPrivateData(): Promise<SheetRow[]> {
  return fetchTab(TABS.privateData);
}

export async function getRenewals(): Promise<SheetRow[]> {
  return fetchTab(TABS.renewals);
}

/**
 * Appends a row to a Google Sheet tab.
 * Uses the Google Sheets API v4 with the sheet's public edit access.
 * Requires the GOOGLE_SHEETS_API_KEY environment variable for write access.
 * Falls back to a warning if no API key is configured.
 */
export async function appendToSheet(tab: string, values: string[]): Promise<void> {
  const apiKey = process.env.GOOGLE_SHEETS_API_KEY;

  if (!apiKey) {
    console.warn(
      `[GoogleSheets] No API key configured for writing. Row not appended to ${tab}. ` +
      `Data will still be stored in the local MySQL database as fallback.`
    );
    return;
  }

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${encodeURIComponent(tab)}:append`;
  const params = {
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    key: apiKey,
  };

  const body = {
    values: [values],
  };

  try {
    await axios.post(url, body, { params, timeout: 15000 });
  } catch (error) {
    console.error(`[GoogleSheets] Failed to append row to ${tab}:`, error);
    throw error;
  }
}

/**
 * Updates a specific row in a Google Sheet tab.
 */
export async function updateSheetRow(
  tab: string,
  rowIndex: number,
  values: string[]
): Promise<void> {
  const apiKey = process.env.GOOGLE_SHEETS_API_KEY;

  if (!apiKey) {
    console.warn(
      `[GoogleSheets] No API key configured for writing. Row update skipped for ${tab}.`
    );
    return;
  }

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${encodeURIComponent(tab)}!A${rowIndex}:update`;
  const params = {
    valueInputOption: "RAW",
    key: apiKey,
  };

  const body = {
    values: [values],
  };

  try {
    await axios.put(url, body, { params, timeout: 15000 });
  } catch (error) {
    console.error(`[GoogleSheets] Failed to update row ${rowIndex} in ${tab}:`, error);
    throw error;
  }
}

export { SHEET_ID };
