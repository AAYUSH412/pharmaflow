/**
 * Map Indian state name to 2-digit GST state code.
 * Mirrors the backend mapping in apps/api/src/utils/gst-calculator.ts
 */

const stateCodes: Record<string, string> = {
  "Andhra Pradesh": "37",
  "Arunachal Pradesh": "12",
  "Assam": "18",
  "Bihar": "10",
  "Chhattisgarh": "22",
  "Goa": "30",
  "Gujarat": "24",
  "Haryana": "06",
  "Himachal Pradesh": "02",
  "Jharkhand": "20",
  "Karnataka": "29",
  "Kerala": "32",
  "Madhya Pradesh": "23",
  "Maharashtra": "27",
  "Manipur": "14",
  "Meghalaya": "17",
  "Mizoram": "15",
  "Nagaland": "13",
  "Odisha": "21",
  "Punjab": "03",
  "Rajasthan": "08",
  "Sikkim": "11",
  "Tamil Nadu": "33",
  "Telangana": "36",
  "Tripura": "16",
  "Uttar Pradesh": "09",
  "Uttarakhand": "05",
  "West Bengal": "19",
  "Delhi": "07",
  "Jammu and Kashmir": "01",
  "Ladakh": "38",
  "Puducherry": "34",
  "Chandigarh": "04",
  "Andaman and Nicobar": "35",
  "Dadra and Nagar Haveli": "26",
  "Daman and Diu": "25",
  "Lakshadweep": "31",
};

export function getStateCode(stateName: string | null | undefined): string | null {
  if (!stateName) return null;
  const trimmed = stateName.trim();
  // Exact match first
  if (stateCodes[trimmed]) return stateCodes[trimmed];
  // Case-insensitive fallback
  const lower = trimmed.toLowerCase();
  for (const [name, code] of Object.entries(stateCodes)) {
    if (name.toLowerCase() === lower) return code;
  }
  return null;
}
